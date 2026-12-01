"""Sample CPU, RSS, PSS, and inotify marks for a VS Code Linux process tree."""
import argparse
import json
import os
from pathlib import Path
import statistics
import time

PROC = Path('/proc')
TICKS = os.sysconf('SC_CLK_TCK')


def process_table():
    table = {}
    for entry in PROC.iterdir():
        if not entry.name.isdigit():
            continue
        try:
            fields = (entry / 'stat').read_text().rsplit(')', 1)[1].split()
            table[int(entry.name)] = (int(fields[1]), int(fields[11]) + int(fields[12]), int(fields[19]))
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            continue
    return table


def tree_snapshot(root):
    table = process_table()
    if root not in table:
        raise SystemExit('The root PID exited during sampling.')
    descendants = {root}
    while True:
        current = descendants | {pid for pid, (parent, _, _) in table.items() if parent in descendants}
        if current == descendants:
            break
        descendants = current
    return {(pid, table[pid][2]): table[pid][1] for pid in descendants}


def memory_and_watchers(snapshot):
    rss = pss = marks = 0
    unreadable = 0
    for pid, _ in snapshot:
        process = PROC / str(pid)
        try:
            fields = (process / 'smaps_rollup').read_text().splitlines()
            rss += next(int(line.split()[1]) for line in fields if line.startswith('Rss:'))
            pss += next(int(line.split()[1]) for line in fields if line.startswith('Pss:'))
            for fd in (process / 'fd').iterdir():
                try:
                    if os.readlink(fd) == 'anon_inode:inotify':
                        marks += (process / 'fdinfo' / fd.name).read_text().count('inotify wd:')
                except (FileNotFoundError, ProcessLookupError):
                    continue
        except (OSError, StopIteration):
            unreadable += 1
    return rss, pss, marks, unreadable


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pid', type=int, help='Main VS Code/Electron PID, excluding the CLI wrapper')
    parser.add_argument('--seconds', type=int, default=30)
    args = parser.parse_args()
    if args.seconds < 1:
        parser.error('--seconds must be positive')
    samples = []
    previous = tree_snapshot(args.pid)
    prior_time = time.monotonic()
    for _ in range(args.seconds):
        time.sleep(1)
        current = tree_snapshot(args.pid)
        now = time.monotonic()
        ticks = sum(value - previous.get(key, value) for key, value in current.items())
        rss, pss, marks, unreadable = memory_and_watchers(current)
        samples.append((100 * ticks / (TICKS * (now - prior_time)), rss, pss, marks, unreadable))
        previous, prior_time = current, now
    cpu = sorted(sample[0] for sample in samples)
    print(json.dumps({
        'samples': len(samples),
        'mean_cpu_percent_one_core': round(statistics.mean(cpu), 2),
        'p95_cpu_percent_one_core': round(cpu[(95 * len(cpu) + 99) // 100 - 1], 2),
        'median_rss_mib_shared_pages_recounted': round(statistics.median(s[1] for s in samples) / 1024, 2),
        'median_pss_mib': round(statistics.median(s[2] for s in samples) / 1024, 2),
        'median_inotify_marks_fd_sum': statistics.median(s[3] for s in samples),
        'max_unreadable_processes': max(s[4] for s in samples),
    }, indent=2))


if __name__ == '__main__':
    main()
