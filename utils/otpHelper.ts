/**
 * Thin wrapper over the static OTP approach so pages/tests don't know about DynamoDB details.
 * Flow: UI triggers "Send OTP" -> service writes OTP record -> helper overwrites value -> UI enters it.
 */
import { getEnv } from '../config/environments';
import { DynamoDbHelper } from './dynamoDbHelper';

export type OtpChannel = 'SMS' | 'EMAIL';

export class OtpHelper {
  constructor(private readonly dynamo: DynamoDbHelper) {}

  /** The OTP service keys records as <channel>#<destination>#<orderId>. */
  static buildKey(channel: OtpChannel, destination: string, orderId: string): string {
    return `${channel}#${destination}#${orderId}`;
  }

  async prepareStaticOtp(channel: OtpChannel, destination: string, orderId: string): Promise<string> {
    return this.dynamo.setStaticOtp({ otpKey: OtpHelper.buildKey(channel, destination, orderId) });
  }

  /** A value guaranteed to differ from the static OTP, for negative tests. */
  static wrongOtp(): string {
    const valid = getEnv().staticOtp;
    return valid === '000000' ? '111111' : '000000';
  }

  async getOtpRecord(channel: OtpChannel, destination: string, orderId: string): Promise<Record<string, unknown> | undefined> {
    return this.dynamo.getItem(getEnv().aws.otpTable, { otpKey: OtpHelper.buildKey(channel, destination, orderId) });
  }
}
