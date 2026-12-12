"""Check the published summaries without the non-public spatial key."""

import hashlib
import json
import math
from collections import Counter
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent


def read(name):
    return json.loads((HERE / name).read_text(encoding="utf-8"))


def require(condition, label):
    if not condition:
        raise ValueError(label)


def verify():
    hashes = read("checksums.json")
    for filename, digest in hashes.items():
        path = HERE / filename
        require(path.resolve().parent == HERE, "Invalid source path")
        require(hashlib.sha256(path.read_bytes()).hexdigest() == digest, filename)
    trial = read("selection.json")
    sample = read("samples.json")
    require(sample["sampleSHA256"] == trial["ranking"]["sha256"]["draws.json"],
            "Sample provenance")
    stamps = [trial[key]["utc"] for key in ("design", "ranking", "beforeLabels", "register")]
    timeline = [datetime.fromisoformat(x) for x in stamps + [trial["mapOpening"]]]
    require(all(a < b for a, b in zip(timeline, timeline[1:])), "Event order")
    predictions = trial["predictions"]
    require([p["rank"] for p in predictions] == list(range(1, 25)), "Ranking")
    require(all(a["score"] >= b["score"] for a, b in zip(predictions, predictions[1:])),
            "Unordered scores")
    hits = [i for i in sample["matchedProposalRanks"] if i <= trial["selected"]]
    require(hits == [p["rank"] for p in predictions if p["directMatch"]] == [5],
            "Observed match")
    require(len(sample["matchedProposalRanks"]) == trial["result"]["retained_pool_at_50"],
            "Proposal matches")
    require(trial["strictReference"]["eligible"] == 0, "Narrow class")
    draw = trial["extraDraw"]
    require(int(draw["seed"], 16) % 24 + 25 == draw["rank"] == 47 and
            not draw["inPrimary"], "Supplementary draw")
    for source, field in (("gridNonzero", "random_grid"), ("terrainNonzero", "random_proposals")):
        values = sample[source]
        require(len(set(i for i, n in values)) == len(values), "Duplicate draw")
        require(all(1 <= i <= 999 and 1 <= n <= 24 for i, n in values), "Invalid count")
        frequencies = Counter(str(n) for i, n in values)
        frequencies["0"] = 999 - len(values)
        report = trial["result"][field]
        require(dict(frequencies) == report["frequencies"], field)
        require(len(values) == report["at_least_observed"], "Tail count")
        require((len(values) + 1) / 1000 == report["plus_one"], "Plus-one comparison")
    tiles = sample["anonymousTiles"]
    require(len(tiles) == 18 and sum(t["sampled"] for t in tiles) == 24, "Tile counts")
    require(sum(t["available"] for t in tiles) == trial["ranked_points"], "Pool size")
    require(sum(t["matching"] for t in tiles) == len(sample["matchedProposalRanks"]),
            "Matching proposals")
    no_matches = math.prod(
        math.comb(t["available"] - t["matching"], t["sampled"]) /
        math.comb(t["available"], t["sampled"]) for t in tiles
    )
    require(abs(1 - no_matches - sample["probabilityAnyWithinPool"]) < 1e-8,
            "Exact comparison")
    profiles = read("profiles.json")["surveys"]
    require([r["passing"] for r in profiles] == [62, 61], "Profile counts")
    for row in profiles:
        curves = row["summaryByRadius_m"]
        require(row["directions"] == 72 and 0 <= row["strict"] <= row["passing"] <= 72,
                "Threshold ordering")
        require(all(len(curves[name]) == 51 for name in ("p10", "p50", "p90")), "Radii")
        require(all(a <= b <= c for a, b, c in zip(curves["p10"], curves["p50"],
                                                    curves["p90"])), "Percentile order")
    england = read("english-check.json")
    require(england["outcomes"][0]["listEntry"] == 1012868 and
            len(england["outcomes"]) == 4, "English calibration")
    print("Verified files, event order, ranks, sample histograms, profiles and English check.")


if __name__ == "__main__":
    verify()
