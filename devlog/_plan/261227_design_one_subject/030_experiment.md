# Phase 4: prepare the next experiment

Three requests with four ways each, 12 folders, two proposals per folder, one model. The folders were built from an
older draft. Which folder uses which way stays in `private/key.json` and is written nowhere else.

1. List `out/`, `choice.json` and files newer than `TASK.md` in the 12 folders here and on the three hosts, and search the
   threads for each old id. Stop if one holds work or has a thread.
2. Run `setup.py` once with the old key in place. It has to stop with "exists".
3. Remove the old round, only inside `opus-2612`: `work/<id>` here and on the host, for ids that match
   `^[0-9a-f]{6}$` and nothing else. The old key and launch file go last.
4. Empty `guide-new` and fill it from the commit with `git archive`. The `dev` guide lies in `matrix-2612`, which is out of
   scope. It equals the committed `dev` skill now. If that changes, the copy goes into a new folder inside `opus-2612`.
5. Run `python3 setup.py known_hosts_render` inside `opus-2612`. It draws new ids and an order that nobody has seen. It
   writes the key only at the end, so after a failure list `work/`, remove those ids here and on the hosts, and run it again.
6. On every host compare the SHA-256 of each file of the `new` guide with the commit, the other guides with their source,
   and `TASK.md` with the message in `launch.json`. Print totals only, because a result per folder gives the key away.
7. Check `launch.json`: 12 entries, three hosts, all fields, the same model, 12 ports that nothing listens on.
8. Check that no thread was started for one of the ids.

Acceptance: criterion c-5. Starting is left to the parent after the owner agrees.
