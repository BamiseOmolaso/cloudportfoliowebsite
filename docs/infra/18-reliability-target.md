# 18 · A reliability target: SLO, error budget and burn rate

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

**Status:** live since 28 December 2026. The first full 30 days end on 27 January 2027.

**Code to review** (click to open the real files):

- What opens the site: [35-blackbox-exporter.yaml](../../infra/k8s/apps/monitoring/35-blackbox-exporter.yaml)
- The sums and the warnings: [10-prometheus-config.yaml](../../infra/k8s/apps/monitoring/10-prometheus-config.yaml)
- Where the history is kept: [20-prometheus.yaml](../../infra/k8s/apps/monitoring/20-prometheus.yaml)
- The tests: [slo-rules.test.yml](../../infra/tests/slo-rules.test.yml), run by [test-alert-rules.sh](../../infra/scripts/test-alert-rules.sh)

**After this page you can explain:** how reliable this site promises to be, how that is measured, and
when a failure is worth an email.

## The words

| Word | In everyday words | Here |
|---|---|---|
| **SLI** (service level indicator) | The thing you measure | The share of checks that succeed |
| **SLO** (service level objective) | The target for it | 99.5% over 30 days, for each page |
| **Error budget** | How much failure the target allows | 0.5%: about 3 hours 36 minutes in 30 days |
| **Burn rate** | How fast the budget is being used. 1 means it lasts exactly 30 days | 14.4 or more sends the urgent warning |
| **SLA** (service level agreement) | A promise to customers, with a penalty | None. This is my own target |

**Why 99.5%, and not 99.9%.** 99.9% allows about 43 minutes in 30 days. This is one server with one copy
of the website, looked after by one person who sleeps. A target that cannot be met teaches everyone to
ignore it.

## What is checked

Every minute, a small program called `blackbox-exporter` opens two addresses, as a visitor would:

| Check | Address | Succeeds when |
|---|---|---|
| `home` | The home page | It answers "200 OK" over HTTPS within 10 seconds |
| `database` | `/api/blog?status=published` | The same, and the answer contains `"slug"` |

The second one looks for a word because that address answers "200 OK" with an empty list when the
database is down ([doc 13](13-monitoring.md#watching-the-website-from-outside)). It needs at least one
published post.

```mermaid
flowchart LR
  B["blackbox-exporter<br/>every minute"] -->|"opens the site"| C["Cloudflare"] --> W["The website"]
  P["Prometheus<br/>keeps 35 days"] -->|"did it work? how long?"| B
  P -->|"budget burning"| A["Alertmanager"] -->|"email"| Y["Your inbox"]
  U["UptimeRobot<br/>outside the server"] -->|"every 5 minutes"| C
```

## Two measurements, on purpose

`blackbox-exporter` runs **on the server it checks**. When the whole server stops, so does the measuring,
and those minutes are simply missing. Its number can look better than the truth.

| Source | Used for | Weakness |
|---|---|---|
| **UptimeRobot**, outside | **The official availability number** | Every 5 minutes, so it misses short problems |
| **blackbox-exporter**, inside | Fast warnings, response times, the budget graph | Cannot see an outage of the whole server |

When the two disagree, quote the lower one.

## The two warnings

Warning on every failed check would send emails about nothing. These ask instead: *at this speed, how
soon is the budget gone?*

| Warning | Fires when | At that speed the budget is gone in | Do |
|---|---|---|---|
| `WebsiteBudgetBurningFast` | More than 7.2% of checks failed in the last hour **and** the last 5 minutes | About 2 days | Look now |
| `WebsiteBudgetBurningSlowly` | More than 3% failed in the last 6 hours **and** the last 30 minutes | About 5 days | Look today |

**Why two windows each.** The long one proves that it is serious. The short one proves that it is still
happening, so the warning stops soon after the fix.

**Where 14.4 comes from:** at that speed, one hour uses 2% of a 30-day budget (14.4 ÷ 720 hours).
7.2% is 14.4 × 0.5%.

In the first hours after switching on there is little history, so one failed check can send a warning.

## When a warning arrives

1. Open the site yourself, on a phone without Wi-Fi.
2. Which check failed? The email names it.
   - `database` only: the website runs, Postgres does not answer. Go to [doc 07](07-postgres.md).
   - Both: the website, Cloudflare or the domain. Go to [troubleshooting](../troubleshooting/README.md).
3. Did a release just go out? Roll it back first, then look for the cause
   ([runbook 03](runbooks/03-release-and-rollback.md)).
4. Afterwards, write down what happened, how long it lasted, and what will change.

## When the budget is used up

- No new features go live until it recovers. Fixes and security updates still do.
- The next piece of work is whatever caused most of the loss.

That is the point of a budget: it settles the argument between "ship it" and "make it safer" with a number.

## See the numbers

**1.** Turn the tunnel on ([doc 12](12-wireguard.md)).

**2.** Run this and leave it open. "Handling connection" means that it works:

```bash
kubectl --kubeconfig ~/.kube/hetzner-portfolio.yaml -n monitoring port-forward svc/prometheus 9090:9090
```

**3.** Open http://localhost:9090, paste one of these and press **Execute**:

| Question | Paste | A healthy answer |
|---|---|---|
| Availability so far | `page:probe_success:ratio30d` | 0.995 or more (1 = 100%) |
| Budget left | `page:error_budget_left:ratio30d` | Above 0 (1 = all, 0 = none, below 0 = target missed) |
| Checks in the last day | `count_over_time(probe_success[1d])` | About 1,440 for each page |
| Response time that 95% of checks beat, last day, in seconds | `quantile_over_time(0.95, probe_duration_seconds[1d])` | Under 1. On the first day: 0.67 for `home`, 0.22 for `database` |

Until 30 days have passed, the first two cover only the days measured so far. **Say so when you quote them.**

**4.** Look at two more pages:

- http://localhost:9090/targets: both `website` jobs should be **Up**.
- http://localhost:9090/alerts: `Watchdog` should be firing, because it proves that warnings work. The two
  `WebsiteBudgetBurning` warnings should be quiet.

**5.** Press **Ctrl + C** to close the view. The measuring carries on.

## Build it yourself, step by step

For a rebuild, or for another project. Prometheus and Alertmanager must already be running
([doc 13](13-monitoring.md)). The files are in `infra/k8s/apps/monitoring/`.

1. **Choose what to measure.** The pages visitors need most: here, the home page and one that needs the
   database.
2. **Choose the target.** Pick one that you can meet, and work out the failure it allows:
   30 days × 24 hours × 0.5% = 3.6 hours.
3. **Check there is room.** `kubectl top nodes` should show memory below 80%. Prometheus may use up to 3 GB
   of the server's main disk.
4. **Add the program that opens the pages:** `35-blackbox-exporter.yaml`.
5. **Tell Prometheus to ask it every minute:** the two `website` jobs in `10-prometheus-config.yaml`.
6. **Allow the connection:** port 9115 in `60-networkpolicy.yaml`.
7. **Keep more than 30 days of measurements on a disk:** the storage and the two `retention` settings in
   `20-prometheus.yaml`. Moving to the disk loses the old measurements once.
8. **Add the sums and the two warnings:** the `slo-errors` and `slo-30-days` groups in
   `10-prometheus-config.yaml`.
9. **Test the rules:** `bash infra/scripts/test-alert-rules.sh` should end with `SUCCESS`.
10. **Release it** with the [step by step checklist](../CONTRIBUTING.md#the-whole-job-step-by-step).
11. **Check it.** `kubectl -n monitoring get pvc` should show `prometheus-data` as **Bound**. Then follow
    "See the numbers" above.
12. **Add a monitor outside the server,** such as UptimeRobot
    ([doc 13](13-monitoring.md#watching-the-website-from-outside)).

## Change it safely

After editing the rules, run the tests. CI runs them too:

```bash
bash infra/scripts/test-alert-rules.sh
```

Then raise `config-version` in `20-prometheus.yaml` so the pod restarts with the new rules.

## What was tested

On 26 December 2026:

- **With made-up measurements:** a healthy site, a two-minute blip, a full outage, a page failing one check
  in twenty, and the budget sum. Four deliberately broken copies of the rules were all caught.
- **On a temporary local cluster:** both checks opened the live site and succeeded. With the home check
  pointed at an address that does not exist, the fast warning reached Alertmanager and named the page.
- A pod that is not Prometheus was refused by `blackbox-exporter`.
- Measurements from before a restart of Prometheus were still there afterwards.

On the live server, on 28 December 2026: both checks succeeded, the storage was **Bound**, and
`blackbox-exporter` used 7 MB of memory. The server as a whole used 78%.

Not tested yet: a budget warning email from the live server. UptimeRobot is running, and the owner has
received its test alarm email.

## Check yourself

1. What is the difference between the SLI and the SLO?
2. Why does each warning look at two lengths of time?
3. Which number do I quote if the two sources disagree, and why?
4. The budget is used up on day 12. What changes?
