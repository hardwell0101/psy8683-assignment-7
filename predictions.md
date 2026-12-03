# Predictions (Assignment 7)

Written by Hakimi on 2026-12-02, before the first Run-mode run, and committed
with the `predictions-a7:` prefix. They are not changed afterwards; the report
compares them with what happened.

Runs planned: my own quiet run (built-in screen at 60 Hz, nothing else
open), my own muted-video run, and one naive tester who has not read the
specification. All on this MacBook, in the browser, served by `serve.py`.

## 1. Screen rate
What will the frame log show as the usual time between frames on the
built-in screen set to 60 Hz?

> Screen rate: about 16.7 ms between frames (1000 ÷ 60).

## 2. Checker verdicts on my quiet run
Which properties do I expect to PASS, and which one am I least sure about?

> Checks: almost everything PASSes. Q8 and Q9 come out PILOT, since only watching a run can judge them. I'm least sure about I4, the timing and screen-rate check.

## 3. Late frames
How many late frame intervals (longer than 25 ms) do I expect in the quiet
run, and in the muted-video run? On which screen do I expect them?

> Late frames: quiet run 0 to 2. Video run more, maybe 5 to 20. Most likely on screen changes: the outcome screen with its image, and the start of the typing task.

## 4. Achieved timing
The targets are 1250 ms ("Next trial starting..."), 1000 ms (the "Press
SPACEBAR" hint) and 50 ms (end of typing). How far off do I expect each to
be, and in which direction?

> Timing:
>
> Announcement: about 1250 to 1267 ms, up to one frame late.
>
> Hint: about 1000 to 1017 ms, slightly late.
>
> Typing end: about 50 to 53 ms, slightly late.
>
> None of them early.

## 5. The naive tester
Where will someone who has not read the specification get stuck or do
something unexpected (instructions, clicking the slider, the typing task,
breaks)?

> The naive tester will likely get stuck on:
>
> pressing Space before clicking the slider (nothing happens until they click)
>
> the typing task, if they type "1" and press Space too fast (the 250 ms pause)
>
> knowing to press Space again after a break

## 6. Something new
What will the checker find on real runs that it did not find on the
autopilot test runs?

> Something new: effects from real hands and a real screen, like a held Space key, slower and uneven responses, and late frames under video load. It may also find small timing slips the test runs didn't have.

## 7. Three bins
Which timing claims can software timestamps verify, which can only be
bounded, and which need hardware (for example a light sensor)?

> Three bins:
>
> Software can verify: order of screens, the 250 ms typing gap, the 50 ms typing end, and the time between screens in software (1250 ms, 1000 ms).
>
> Only bounded: when the screen actually changed. It's within about one frame (17 ms) of the logged time.
>
> Needs hardware (a light sensor): the true moment the image appeared on the display.
