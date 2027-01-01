# Plugin settings

Set these in the active Hermes profile's `config.yaml`. You only need to include the values you want to change. For example, to include the `builder` profile and create a Kanban alert when starting context grows by at least 25%:

```yaml
plugins:
  entries:
    hermes-metrics:
      settings:
        profiles: [builder]
        context_alert: true
        context_alert_percent: 25
```

| Setting                      | Type    | Default | What it controls                                                                                                                               |
| ---------------------------- | ------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `quota_file`                 | string  | `""`    | Path to the [local subscription readings JSON](quota-signal.md). An empty path leaves subscription readings off; token usage is still counted. |
| `profiles`                   | list    | `[]`    | Names of additional profiles to count. The active profile is always included; `default` names the root profile.                                |
| `context_alert`              | boolean | `false` | Enables the hourly check that can open a blocked Kanban card when starting context grows.                                                      |
| `context_alert_percent`      | integer | `10`    | Minimum percentage increase in median starting context: the last 24 hours compared with the preceding seven days.                              |
| `context_alert_min_sessions` | integer | `5`     | Minimum number of sessions in **each** comparison window. Cards and chats are compared separately.                                             |
| `tools_medium`               | integer | `15`    | First task-score point for tool calls.                                                                                                         |
| `tools_high`                 | integer | `60`    | Second task-score point for tool calls.                                                                                                        |
| `minutes_medium`             | integer | `5`     | First point for active minutes.                                                                                                                |
| `minutes_high`               | integer | `20`    | Second point for active minutes.                                                                                                               |
| `calls_medium`               | integer | `20`    | First point for model calls.                                                                                                                   |
| `calls_high`                 | integer | `80`    | Second point for model calls.                                                                                                                  |

The six task thresholds are inclusive and score independently. At the defaults, a task with 60 tool calls, two active minutes and three model calls scores two points, so it is medium, not hard. See [Tasks and levels](measures.md#tasks-and-levels) for the full scoring rule.
