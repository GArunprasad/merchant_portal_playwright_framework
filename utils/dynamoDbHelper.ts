/**
 * DynamoDB helper used for two things:
 *  1. Backend verification - after a UI/API action, read the record the service wrote and assert on it.
 *  2. Test enablement - write the static OTP for a customer/order in non-prod so the OTP step is deterministic.
 *
 * Uses the AWS SDK v3 DocumentClient so we work with plain JS objects instead of AttributeValue maps.
 * Credentials come from the default provider chain (GitHub OIDC role in CI, AWS profile locally).
 */
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  QueryCommand,
  DeleteCommand,
  type NativeAttributeValue,
} from '@aws-sdk/lib-dynamodb';
import { getEnv, assertNonProd } from '../config/environments';
import { Timeouts } from '../config/timeouts';
import { DateUtils } from './dateUtils';
import { createLogger } from './logger';
import { pollUntil } from './waitUtils';

export type DynamoKey = Record<string, NativeAttributeValue>;
export type DynamoItem = Record<string, unknown>;

const log = createLogger('dynamo');

export interface StaticOtpParams {
  /** Partition key used by the OTP service - usually the customer mobile or order ID. */
  otpKey: string;
  otp?: string;
  /** Minutes until the OTP record expires (mirrors the service's TTL). */
  ttlMinutes?: number;
}

export class DynamoDbHelper {
  private readonly doc: DynamoDBDocumentClient;

  constructor(region: string = getEnv().aws.region, client?: DynamoDBClient) {
    const base = client ?? new DynamoDBClient({ region });
    this.doc = DynamoDBDocumentClient.from(base, {
      marshallOptions: { removeUndefinedValues: true, convertClassInstanceToMap: true },
    });
  }

  async getItem<T extends DynamoItem = DynamoItem>(tableName: string, key: DynamoKey): Promise<T | undefined> {
    const { Item } = await this.doc.send(new GetCommand({ TableName: tableName, Key: key, ConsistentRead: true }));
    log.debug(`GET ${tableName}`, { key, found: Boolean(Item) });
    return Item as T | undefined;
  }

  async putItem(tableName: string, item: DynamoItem): Promise<void> {
    await this.doc.send(new PutCommand({ TableName: tableName, Item: item }));
    log.debug(`PUT ${tableName}`, { item });
  }

  /** Builds a SET expression from a plain object, e.g. { status: 'ACTIVE' } -> SET #status = :status */
  async updateItem(tableName: string, key: DynamoKey, changes: DynamoItem): Promise<DynamoItem | undefined> {
    const names: Record<string, string> = {};
    const values: Record<string, unknown> = {};
    const sets = Object.entries(changes).map(([field, value]) => {
      names[`#${field}`] = field;
      values[`:${field}`] = value;
      return `#${field} = :${field}`;
    });
    const { Attributes } = await this.doc.send(
      new UpdateCommand({
        TableName: tableName,
        Key: key,
        UpdateExpression: `SET ${sets.join(', ')}`,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: 'ALL_NEW',
      }),
    );
    log.debug(`UPDATE ${tableName}`, { key, changes });
    return Attributes;
  }

  async queryByIndex<T extends DynamoItem = DynamoItem>(
    tableName: string,
    indexName: string,
    keyName: string,
    keyValue: string | number,
  ): Promise<T[]> {
    const { Items } = await this.doc.send(
      new QueryCommand({
        TableName: tableName,
        IndexName: indexName,
        KeyConditionExpression: '#k = :v',
        ExpressionAttributeNames: { '#k': keyName },
        ExpressionAttributeValues: { ':v': keyValue },
      }),
    );
    return (Items ?? []) as T[];
  }

  async deleteItem(tableName: string, key: DynamoKey): Promise<void> {
    await this.doc.send(new DeleteCommand({ TableName: tableName, Key: key }));
  }

  /**
   * Waits for a record written asynchronously (e.g. by a Lambda after an API call),
   * optionally until a predicate on the item is true (status moved to APPROVED, etc).
   */
  async waitForRecord<T extends DynamoItem = DynamoItem>(
    tableName: string,
    key: DynamoKey,
    predicate: (item: T) => boolean = () => true,
    timeoutMs: number = Timeouts.dynamoPoll,
  ): Promise<T> {
    const item = await pollUntil(
      () => this.getItem<T>(tableName, key),
      (found) => found !== undefined && predicate(found),
      { timeoutMs, intervalMs: Timeouts.dynamoPollInterval, description: `record in ${tableName} ${JSON.stringify(key)}` },
    );
    return item as T;
  }

  /**
   * Static OTP method (NON-PROD ONLY).
   * The OTP service stores a hashed/plain OTP against a key with a TTL. Instead of reading SMS,
   * the test overwrites the OTP value with a known static value, then types that value in the UI.
   * The guard refuses to run if the environment URLs don't look like QA/DEV.
   */
  async setStaticOtp({ otpKey, otp = getEnv().staticOtp, ttlMinutes = 5 }: StaticOtpParams): Promise<string> {
    assertNonProd();
    const table = getEnv().aws.otpTable;
    await this.waitForRecord(table, { otpKey }); // the app must have generated an OTP first
    await this.updateItem(
      table,
      { otpKey },
      {
        otpValue: otp,
        attempts: 0,
        status: 'ISSUED',
        updatedBy: 'automation',
        expiresAt: DateUtils.epochSeconds(DateUtils.addMinutes(ttlMinutes)),
      },
    );
    log.info(`Static OTP applied for key ${otpKey}`);
    return otp;
  }
}
