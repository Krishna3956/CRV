# Changelog

## 0.1.30

### Telemetry now leaves on a short timer instead of on exit

The default `flushIntervalMs` is 250ms, down from 5000. A queue that reaches
`maxBatchSize` also flushes immediately rather than waiting out the interval.

This is a patch rather than a breaking change because the old default did not work as documented: an MCP server is usually a child
process, and the host that spawned it exits and kills the child when its own
work ends. With a five-second interval, a short script - exactly the example in
the docs - finished before its first flush, and its events were only written to
a spool file. The first run's telemetry, which is the run a new developer looks
at, was the run most likely to be lost.

`exitFlushTimeoutMs` stays as a second chance and now defaults to 5000ms. The
spool message says how many events were saved, where, and what to do about it.

### Known limitation

Delivery happens during the run, so a process that ends abruptly - the child
killed by its host, or `SIGKILL` - can still lose its last batch to the spool.
Those events are sent by the next run that uses the same key. If you need the
last events delivered before exit, call `flush()` yourself.
