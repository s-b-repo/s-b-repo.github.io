# Layer-by-Layer SSD Streaming with Peregrine

## Abstract

Peregrine is a Rust inference engine for running models whose weights exceed available memory. Its development build can place complete transformer layers on several SSDs, read a bounded window of upcoming weights and decode one layer’s weights at a time. This lets the engine reduce resident weight memory and overlap storage reads with computation. The earlier GLM-5.2 benchmark below provides measurements for a separate path that streams routed expert weights.

## Placing layers on drives

`peregrine-reshard --layer-drive` writes one SafeTensors shard per transformer layer. With two SSDs, it places layers 0, 2 and 4 on the first drive and layers 1, 3 and 5 on the second, continuing in forward order. The primary model directory holds the embedding, final norm, output head, optional multi-token prediction head and configuration files. Its `model_paths.json` tells the loader which additional directories to index.

The resharding tool copies each tensor in its existing encoding. Its `--verify` option reopens both layouts and compares tensor names, metadata and bytes. The placement and copy are implemented by `plan_layers` and `write_layers` in `peregrine-tools`.

## Reading ahead with a bounded window

`COLI_LAYER_STREAM=2` stages a two-layer read window. The planner in `layer_stream.rs` groups tensor ranges by layer and shard, coalesces adjacent ranges and submits reads in rotation across active devices through a Linux `io_uring` ring. Once the current layer’s ranges arrive, `LayerPass` in `model.rs` decodes their weights and queues another layer at the end of the window before running the current layer. Positioned reads load one layer at a time on systems where the ring is unavailable.

The runtime releases each decoded layer before loading the next. The RAM preflight budgets for the staging window, one decoded layer, resident weights and the key-value cache. Streamed attention and dense feed-forward layers run on the CPU. For mixture-of-experts models, `COLI_STREAM=demand` can load one routed expert at a time separately from the layer window. A prefill chunk or batched decode step can reuse the same layer weights across all its rows.

## Validation

The layout test alternates whole layers between two directories, reopens the result through its manifest and checks tensor bytes against the source. The runtime parity test compares outputs from resident and streamed layers on small MLA, GQA and hybrid GDN models. It exercises prompt prefill, single-sequence decode and batched decode.

## Running on two SSDs

With the development build, these commands create a two-drive layout and serve it with a two-layer window so both SSDs can have reads in flight. The destination directories must be new, with their parent paths already available. Use `--dry-run` in place of `--verify` to inspect the proposed layout without writing it.

```sh
peregrine-reshard --model /models/source --out /models/ssd-layout \
  --layer-drive /mnt/ssd-a/layers --layer-drive /mnt/ssd-b/layers --verify
COLI_LAYER_STREAM=2 peregrine-serve --model /models/ssd-layout
```

## Earlier GLM-5.2 expert-streaming benchmark

The 21 August 2026 sweep measured the routed-expert path on a 744-billion-parameter GLM-5.2 int4 checkpoint. The router selects experts for every row in a batch. When several rows select the same expert, the engine reuses its weights for that step. The sweep timed three decode steps per batch size in one process.

| Batch size | Tokens | Decode time (s) | Total tokens/s | Tokens/s per sequence |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 3 | 45.03 | 0.067 | 0.0666 |
| 4 | 12 | 90.93 | 0.132 | 0.0330 |
| 16 | 48 | 241.47 | 0.199 | 0.0124 |

Batch 16 roughly tripled aggregate throughput while each sequence advanced at about one fifth of its single-sequence rate. Across the sweep, combining overlapping expert selections reduced requested weight traffic from 11.349 to 4.090 GB per token, a 64% reduction. The engine recorded 3.939 GB per token from disk. Unused prefetch reads accounted for 7.6% of disk traffic. [Decode sweep and byte counters](https://github.com/s-b-repo/peregrine/blob/main/docs/benchmarks.md#benchmark-pass--2026-08-21-real-glm-52-with-the-byte-ledger)

## Limits and reproduction

The August sweep started with a cold expert cache. Later batch sizes inherited state from earlier ones and the byte counters accumulated across the process. The timing covers decode, excluding model load and HTTP request handling. Collect separate byte counts by running each batch size in a fresh process. [Benchmark methodology](https://github.com/s-b-repo/peregrine/blob/main/docs/benchmarks.md)

The sweep can run offline with a local GLM-5.2 int4 checkpoint and the benchmark build.

```sh
COLI_MODEL=/models/glm-5.2-int4 COLI_LAYER_STREAM=0 COLI_BENCH_STEPS=3 \
  peregrine bench 1 4 16
```

The layer-streaming tests check placement and output parity on fixtures. Throughput across physical SSDs remains to be measured with the same checkpoint, batch size and read window on one drive and several drives. That comparison can measure peak RAM, decode rate and bytes read per drive.
