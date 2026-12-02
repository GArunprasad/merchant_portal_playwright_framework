# Reporting & Quality Metrics

## Reports produced

| Report | Location | Audience |
|---|---|---|
| Playwright HTML | `reports/html` (merged across shards in CI) | Engineers: steps, errors, trace, screenshots, video |
| Allure | `allure-results` -> `allure-report` | Team + leads: trends, suites, tags, flaky history, environment info |
| JUnit XML | `reports/junit/results.xml` | CI test summary |
| JSON | `reports/json/results.json` | Slack/email summary script |
| Trace Viewer | `trace.zip` on failure | Debugging: DOM snapshot per action, network, console |
| Slack / email | Channel + DL | Everyone: pass/fail counts, failed tests, links |

On failure the run keeps **trace**, **screenshot** and **video** (`retain-on-failure`). API calls log method, path, status and correlation ID (masked).

## Quality metrics I tracked

| Metric | How | Target / result |
|---|---|---|
| Automation coverage | Automated regression scenarios ÷ total regression scenarios | About 80% |
| Pass rate (nightly) | Passed ÷ executed | ≥ 98% after triage |
| Flaky rate | Tests passing only on retry ÷ executed | < 2%; quarantined with Jira |
| Execution time | Nightly wall-clock | About 50% lower after Docker + sharding |
| Manual effort saved | Manual regression hours before vs after | About 65% less |
| Script duplication | Shared POs/utils/fixtures | About 40% less duplicated code |
| Defect leakage | Prod defects ÷ total defects found | Tracked per release |
| Defects by type/severity | Jira dashboard | Reviewed in sprint review |
| Time to triage | Alert to Jira ticket / fix | Same morning |
| AI-assisted fixes | Script failures fixed with Copilot/Claude suggestions | 50+ scripts, about 1 hour saved per fix |

## Sprint / release test summary (template)

1. Scope tested (stories, features, environments, build numbers)
2. Execution: planned vs executed vs passed/failed/blocked (automated and manual)
3. Defects: opened/closed by severity, open with workaround, links
4. Risks and known issues
5. Coverage and automation added this sprint
6. Recommendation: go / no-go

Shared through Confluence and Slack after each release.
