# History discovery

## Decision before implementation

Find a remembered outfit when the only clue is one piece, a combination or a day on a trip. Use just explicit logs. One local search drives the calendar and a list that works independently of the grid. The month should look like the clothes in it. Keep the existing typography, garment art and quiet surfaces. Selection changes in place, with visible focus and no required animation.

- A date or zone-free ISO time belongs to its written Gregorian day. This includes the local noon used by manual logs and date edits. A timestamp with Z or an offset represents an instant. Group those instants in the device zone by default, as in Replay. An optional time zone applies only to this History view. Use the offset in force on that date. Never infer an original zone, collect a location or store the choice. Refresh on return to the app.
- Changing the view cannot shift a manual date, change Insights, or rewrite a timestamp. Edits use the device date and explain differences before saving. A deliberate date change keeps the existing weather warning. Impossible dates stay available for correction. Keep future entries separate from counts of past days. An empty day means no log.
- One row per record, even for identical outfits. Sort by calendar day, then saved array order. No invented ordering within a day. Avoid editing or deleting by ambiguous ID. Use saved garment details first and label current fallback and missing references. Never load images from a saved record.
- Search all records before pagination. Each word must match within the same outfit. Allow a renamed garment's current name as an alias. Tap pieces to narrow by exact identity across dates, including several pieces together. A color strip represents one unambiguous top, bottom and shoes in that order. Use an explicit count on multi-log days and text alternatives throughout.
- Verify the same instant on opposite sides of midnight, both daylight saving transitions, a leap day, multiple outfits, old and ambiguous records, read-only storage, editor behavior, keyboard navigation, both themes, narrow and large text, performance and offline upgrade. Check real iPhone behavior separately.

## Reference points

[Stylebook](https://www.stylebookapp.com/stories/roadtrip_packing.html) already documents multiple outfits per date and searching calendar notes. [Whering](https://whering.co.uk/faq/plan-outfit-in-planner) documents a dated outfit planner. For Fit Roulette the acceptance task is retrieving a pair of specific garments from past logs, then seeing what else went with them across months or time zones. Neither a benchmark of those apps nor a comparative speed claim is implied.

The grid follows the [WAI calendar keyboard example](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/) for directional keys, a single tab stop and full day names. The searchable list must remain usable without the grid.
