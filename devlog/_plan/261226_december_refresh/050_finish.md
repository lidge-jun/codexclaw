# wp5: Finish

1. CHANGELOG under Unreleased, inventory with the measured test count.
2. Build, npm test, gate, prompt-architecture, inventory, smoke, both web builds.
3. Independent review of the whole diff: the workflow trigger change, the CORS test, a sample of at least 30 applied rows against their sources, size rule.
4. Pull request to dev, checks on the exact head, merge. Reruns only for jobs that never got a runner.
5. After a promotion to main: a new pull request shows no startup failure. Offer the owner to make enforce-target a required check on main.
6. Release only after the owner's answer.
