# GAMER ARENA — 2026-12-07 prototype design

User approved starting this project. Keep production ONLINE, MISSION, CHIP, and CPU learning untouched during development. Firebase prohibited; existing Cloudflare free-tier protection is mandatory.

## Confirmed concept
- ARENA has dedicated GAMER training without human matchmaking, synchronized with ONLINE's three independent CPU unit progress records, Lv.1–5, evidence, and one-time CHIP awards. No duplicate reward. Same engine and keys, not a second copy of training data.
- CPU WATCH: local CPU-vs-CPU automatic battle; both sides configurable. No CHIP, no statistics, no learning mutation.
- ARENA competition: registered players enter their own unlocked GAMER Lv.5 KING/KNIGHT/EMPEROR. Freeze the selected unit's existing training evidence for the match. Neither owner controls the fight; observation does not train either CPU. Do not reveal the learning count/content or owner’s Lv.5 defeat count.
- Before showing the board to a spectator, display the two providers' public profiles (name, icon, comment, human PvP wins/losses/win rate), and units. Hide ARENA history/win rate until the match ends. 30-second prediction choice; otherwise ordinary viewing. User wants this even for mid-match arrivals. Never accept a vote after the match ends or a spectator has already been shown the board. Mid-match external information leakage remains an unresolved fairness issue; first prototype has no stake settlement.
- Show supporter avatars by side, separate ARENA cheers (no normal REAR LINE like reward) and shared sparkle effect. Batch and throttle reactions to conserve free tier. Do not expose individual stake amounts unless explicitly requested.
- User wants CHIP as an option for predictions, alongside the discussed EXPECT system. EXPECT is not convertible into CHIP, cash, goods or decoration. No purchases, real-value prizes, transfers or external sales. Final payout rules, eligible stakes, and legal/platform acceptance remain undecided. Existing precedents do not establish legality. Do not enable CHIP wagering in production during this prototype.
- ARENA match result and statistics must not affect PvP stats, Sechs Lichtsäulen, or GAMER first-clear rewards.

## Implementation sequence
1. Freeze a read-only per-unit Lv.5 entry snapshot from current level-progress records. Keep private evidence out of public pre-match profile. (Module and tests in this branch.)
2. CPU WATCH local dual-CPU game loop using existing board rules and search worker; validate setup, legal turns, termination, cancellation, mobile responsiveness.
3. Dedicated ARENA training entry using the existing progress/authenticated reward path. No matchmaking. Verify all shared progress and reward invariants.
4. Match lifecycle, authenticated provider snapshots, shared observation, support avatars and batched cheers. Current learning evidence is local-only; avoid silently replacing or overwriting it. A device must deliberately submit its own snapshot. Identify a reliable result source and measure free-tier usage before shared matches are enabled.
5. Prediction without financial/CHIP stake, 30-second gate, visibility tests, result reveal. Resolve late-join fairness and any stake rules, legally review and test isolated settlement before any production staking. No reliance on a provider's self-reported victory for balance transfers.
6. Browser regression, dry-run deploy, user acceptance, then separately authorized release. The existing public site is unchanged until then.

## Current implementation
The snapshot module is a local foundation, not yet connected to an authenticated endpoint, WATCH UI or live match. `verifiedCleared` must eventually be supplied by authenticated account data; the function alone is not proof of ownership. No new paid service. No deployed feature.
