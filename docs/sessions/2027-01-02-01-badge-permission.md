# 2027-01-02 · 01 · App icon badge permission

## Starting point

Issue #60, exact `d790ba0e8c408ac48dd57250782f085c4adf7679`. Existing icon badge calls lacked required notification permission for installed iOS web apps ([WebKit documentation](https://webkit.org/blog/14112/badging-for-home-screen-web-apps/)). Owner observed app absent from Notifications settings.

## What changed

- Real production controller checks actual badge and Notification API support, tracks current permission and only requests on explicit settings action after the preference is on. Existing enabled preferences recover through that same action even on reload; no startup prompt, denied retry, push subscription, notification content or new infrastructure. Status communicates grant, default, denial, unsupported, disabled and failure; focus/visibility reads changed OS permission. Pending OS request holds safe app update. TEST and practice cannot request or modify badges. Count uses existing critical effective deadline logic and clears when disabled or no critical tasks. No storage format change.
- Localized DE/EN cumulative v0.8.9 note; synthetic actual settings component and browser cases cover explicit action, persistence, granted/denied/default and unsupported, critical count, disable clearing, OS setting refresh, TEST/practice boundary. Exact browser CI required; no native OS badge claim.

## Next session

Independent exact review and both CI, Closer cumulative hold with #56/#58; Lead dispatches #63 after main acceptance. TEST intentionally suppresses OS calls; actual installed PROD badge outcome must not be inferred from TEST. No reinstall, data clearing or isolated release.

Independent review identified transient badge write recovery and possible out-of-order settlement. Serializing exact desired writes prevents an older set from overwriting a newer clear; bounded retry of a failed same-value write only on subsequent foreground, successful current writes clear prior errors, and permission status takes precedence. Synthetic deferred rejection, foreground recovery and disable while old write is pending exercise the actual component. Fresh exact review and both CI required.
