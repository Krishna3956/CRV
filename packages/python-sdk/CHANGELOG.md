# Changelog

## Unreleased - the next release is 0.2.0

### Telemetry now leaves on a short timer instead of on exit

`flush_interval_ms` defaults to 250, down from 5000. An MCP server is usually a
child process, and the host that spawned it exits and kills the child when its
own work ends. With a five-second interval a short script finished before its
first flush, so the first run's telemetry - the run a new developer looks at -
was the run most likely to be lost.

### Known limitation

Delivery happens during the run. A process that ends abruptly can still lose its
last batch to the spool; those events are sent by the next run with the same
key. Call `flush()` before a deliberate exit if you need the last events out.
