# EXPECT Z ARENA — 2026-12-07 prototype design

Official tagline: 勝敗を予想しろ！

User approved starting this project. Keep production ONLINE, MISSION, CHIP, and CPU learning untouched during development. Firebase prohibited; existing Cloudflare free-tier protection is mandatory.

## Confirmed concept
- ARENA has dedicated GAMER training without human matchmaking, synchronized with ONLINE's three independent CPU unit progress records, Lv.1–5, evidence, and one-time CHIP awards. No duplicate reward. Same engine and keys, not a second copy of training data.
- CPU WATCH: local CPU-vs-CPU automatic battle; both sides configurable. No CHIP, no statistics, no learning mutation.
- ARENA competition: automatically pair eligible online registered players' unlocked GAMER Lv.5 KING/KNIGHT/EMPEROR snapshots. No manual matchmaking request. Freeze the selected unit's existing training evidence for the match. Neither owner controls the fight; observation does not train either CPU. Do not reveal the learning count/content or owner’s Lv.5 defeat count.
- Before showing the board to a spectator, display the two providers' public profiles (name, icon, comment, human PvP wins/losses/win rate), and units. Hide ARENA history/win rate until the match ends. 30-second prediction choice; otherwise ordinary viewing. User wants this even for mid-match arrivals. Never accept a vote after the match ends or a spectator has already been shown the board. Mid-match external information leakage remains an unresolved fairness issue; first prototype has no stake settlement.
- Show supporter avatars by side, separate ARENA cheers (no normal REAR LINE like reward) and shared sparkle effect. Batch and throttle reactions to conserve free tier. Do not expose individual stake amounts unless explicitly requested.
- User-approved EXPECT terminology and payout model: see EXPECT rules below. No purchases, real-value prizes, transfers or external sales. Legal/platform acceptance remains unverified; terminology does not change legal treatment. Prototype has no live balance settlement.
- ARENA match result and statistics must not affect PvP stats, Sechs Lichtsäulen, or GAMER first-clear rewards.

## Automatic hosting (user revision, 2026-12-07)
- The site selects two distinct online registered players with an eligible Lv.5 snapshot, then automatically schedules a match. Owners need not be in ARENA or press a matchmaking button.
- Reuse existing REAR LINE presence and notification delivery. Notify online users when a match is scheduled, with a link to the pre-board prediction/observation screen. Notification must not interrupt current gameplay.
- Proposed initial guardrails: only one active ARENA match, avoid immediate repeats of the same pairing, select an eligible unit automatically, respect opt-out, and do not start an empty/invalid match. No new constant polling; trigger from existing presence activity. These are provisional implementation defaults, not final user-approved timings.
- Match result should remain available if a CPU owner goes offline; owners' live gameplay is independent. Frozen snapshots are private and isolated. Local learning cannot be obtained from a different device without synchronization; no fabricated evidence.
- User reaffirmed that CHIP should be usable for predictions and cites FF XI precedent. This is a design preference, not a verified legal determination. Retain original CHIP proposal; no payout or stake code is activated by this change.

## Official broadcast expansion (user revision, 2026-12-07)
- EXPECT Z ARENA also broadcasts human ONLINE and REAR LINE challenge matches, allowing the arena to operate before two registered players unlock GAMER Lv.5. FRIEND, MISSION and ordinary CPU practice are outside this broadcast pool (current interpretation).
- Only GAMER Lv.5 is eligible for automatic competitive CPU entry; lower difficulty/level choices remain available in private CPU WATCH. A verified competitive CPU winner's registered owner receives 5 EXPECT per completed arena match, exactly once. No reward for private CPU WATCH. No changes to existing CHIP rewards.
- Rank registered players by their current EXPECT balance (not lifetime earnings); separate EXPECT ranking.
- Select the one broadcast match completely randomly among eligible matches when the slot is free. No per-match acceptance or refusal for ONLINE/REAR LINE broadcast. Preserve the existing ordinary spectator mode. Show the broadcast notice in the ONLINE and REAR LINE guide before play, with persistent explanatory text accessible from the relevant entry screens. Public-facing information only; never expose private account data.
- Explicit resignation or voluntary exit is a loss for that participant, based on the authoritative existing battle result. A temporary connection failure is not a voluntary exit; use the existing reconnection/timeout rules. Do not rewrite the underlying human battle result for broadcast purposes.
- ARENA cheer limit: two reactions per spectator per match, independent of normal REAR LINE likes. Do not obstruct the active players' board with spectator reactions; show shared sparkle effects in the arena viewer. No CHIP rewards from arena cheers.
- Confirmed viewer eligibility: a registered spectator who has already viewed a match's board cannot participate in EXPECT for that match, even after leaving, refreshing, or reentering. Track by authenticated player ID and match ID, not browser visit; ordinary spectator viewing of the same match also counts. Before the first board view, eligible mid-match arrivals retain the 30-second choice as requested. Human participants already have access to their own board and cannot EXPECT on their own match. Other external disclosure cannot be completely prevented. No match outcome or balance transfer based solely on a client's report.
- Broadcast human match participation award: winner receives 5 EXPECT; loser who plays to the end receives 3 EXPECT; player who explicitly resigns or voluntarily exits receives 0 EXPECT. Award the opponent's normal winner reward when the result records an opponent resignation/exit. Exactly once per broadcast match and registered participant; separate from regular PvP CHIP. The 5/0 CPU-owner reward stays unchanged. Draw/cancellation handling is not yet decided.
- Reuse authoritative human room state and current spectator transport where feasible; no duplicate match simulation or extra always-on polling. The existing site remains unchanged until tested.

## EXPECT rules (user revision, 2026-12-07)
- Use EXPECT terminology for the prediction action and the dedicated point balance.
- A spectator chooses CHIP or EXPECT and a positive integer amount within their balance. Participation is voluntary; no automatic deduction just for watching. Initial release: free observation and cheering, including spectators with zero CHIP or EXPECT. Do not impose a minimum balance or prediction requirement for viewing. Revisit spectator capacity only if actual usage requires it.
- Correct CHIP prediction: return the committed CHIP amount in full, plus the same number of EXPECT points. Incorrect: lose the committed CHIP, receive no EXPECT.
- Correct EXPECT prediction: return the committed EXPECT plus an equal EXPECT reward (2x total). Incorrect: lose the committed EXPECT.
- CHIP participation has a daily cumulative usage cap of 50 CHIP, confirmed by user. Count successful and unsuccessful predictions against the cap, not merely losses (implementation interpretation). EXPECT participation has no daily amount cap beyond the user's balance.
- EXPECT cannot be exchanged for anything, including CHIP, decorations, money, goods or other benefits; no transfer, sale or purchase. Its purpose is repeated prediction participation. No exchange mechanism.
- Proposed settlement safeguards (not yet approved details): reserve balance on confirmation; one prediction per match; cancellation/draw refunds; atomic idempotent settlement. Date boundary, draw handling and late-join fairness remain open. No code or real balances changed by this documentation revision.

## Implementation sequence
1. Freeze a read-only per-unit Lv.5 entry snapshot from current level-progress records. Keep private evidence out of public pre-match profile. (Module and tests in this branch.)
2. CPU WATCH local dual-CPU game loop using existing board rules and search worker; validate setup, legal turns, termination, cancellation, mobile responsiveness.
3. Dedicated ARENA training entry using the existing progress/authenticated reward path. No matchmaking. Verify all shared progress and reward invariants.
4. Match lifecycle, authenticated provider snapshots, shared observation, support avatars and batched cheers. Current learning evidence is local-only; avoid silently replacing or overwriting it. On first use, explain the automatic ARENA participation and allow disabling it; while enabled, publish eligible snapshots automatically when online or when training changes, using existing authenticated presence/update traffic where possible. Identify a reliable result source and measure free-tier usage before shared matches are enabled.
5. Prediction without financial/CHIP stake, 30-second gate, visibility tests, result reveal. Resolve late-join fairness and any stake rules, legally review and test isolated settlement before any production staking. No reliance on a provider's self-reported victory for balance transfers.
6. Browser regression, dry-run deploy, user acceptance, then separately authorized release. The existing public site is unchanged until then.

## Current implementation
The snapshot module is a local foundation, not yet connected to an authenticated endpoint, WATCH UI or live match. `verifiedCleared` must eventually be supplied by authenticated account data; the function alone is not proof of ownership. No new paid service. No deployed feature.

- CPU WATCH core added in `arena-watch.mjs`: both sides use shared placement transitions, existing NORMAL/HARD policy or injected existing GAMER search, immutable separate evidence, legal move validation, official terminal states, cancellation. Tests include nine formations, complete NORMAL/HARD games and two real GAMER Lv1 worker turns. Prototype uses a logical elapsed time (default 1000ms per turn), not yet a live display clock. Browser controller, worker cancellation, animations, sound and actual mobile UI still to be connected. No network or account writes.
