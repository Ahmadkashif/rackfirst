# Rackfirst (folder: offcut)

**Promise:** Cut this week's parts from the metal you already own, and buy only what is left over.

## The buyer
The owner or foreman of a metal shop with 3 to 20 people and a laser, plasma, waterjet or shear. They order sheet and plate once or twice a week. Leftover pieces lean against a wall. Someone may have chalked "16 ga" on one of them.

## Their job today
Before an order, they walk to the rack, guess what might fit, and usually buy a full sheet because checking takes too long. Their cutting software nests one job at a time on the sheet it is told to use.

## Who we serve better than the rivals
Shops that already own a cutting program and already have a full rack. Rivals (see `MARKET.md`) keep the leftovers that their own jobs made and nest one job at a time. We start with the pile that is there today:

1. **Odd shapes get in fast.** Take a phone photo of the piece with a sheet of paper on it, tap the corners, done. Or type the sizes of a rectangle, an L, a notched piece or one with a round bite.
2. **The whole week against the whole rack.** All open jobs are fitted onto all matching pieces at once, leftovers first, and new sheet only for what doesn't fit.
3. **The answer is a buying list in money,** next to what the same jobs would need from new sheet alone.
4. **It works beside the cutting program they have.** Each layout comes out as a DXF with the outline of the piece, plus a printed cut ticket. No new machine setup.

## The journey
Sign up. Pick inches or millimetres. Add materials with sheet sizes and prices. Add the rack: photo, sizes or a spreadsheet; print labels with a code. Add jobs: DXF files or typed sizes, quantity, material, due date, grain. Press "Plan the week". See each layout drawn on its piece, what to buy and what it costs. Keep the layouts you like, hold back a piece, and plan again. Print cut tickets, download DXF files and the order list. Mark a layout as cut: the piece leaves the rack, the parts count as done, and the useful leftover goes back on the rack with a new label. Next week it is all there.

## Acceptance criteria
1. **Right first.** No layout ever overlaps parts, leaves the piece, touches a marked bad area, breaks the gap or edge margin, or turns a part against its grain rule. A separate checker proves it on every layout, in tests and before any file is handed out.
2. **Real drawings.** Reads DXF outlines made of lines, arcs, circles, polylines with bulges, ellipses, splines and blocks, in inches or millimetres; finds outer edge and holes; names what it can't use.
3. **Odd pieces.** Parts are fitted onto L-shaped, notched, holed and traced pieces.
4. **Photo to outline.** A piece traced from a photo at an angle with a paper sheet as scale comes out within a stated, measured error: in 300 simulated photos, 9 of 10 pieces had every corner within 2.1 mm. The user can correct every corner.
5. **Leftovers first, in money.** On public shapes, the plan costs less new metal than nesting on new sheet, and less than the simple way of trying pieces by their bounding box. Figures are in the README.
6. **Good nests.** Measured on public nesting sets with known best answers.
7. **The rack stays true.** Marking a layout as cut updates parts, stock and leftover in one step, and can be undone. Every change shows who and when. Two people can't use the same piece twice.
8. **Finished things out.** Cut ticket PDF with drawing, labels with code, DXF per layout, order list as PDF and CSV.
9. **Works for a stranger.** Sample data without an account; full journey on a phone and a laptop; keyboard and screen reader; axe finds no serious fault.
10. **Private.** One shop can never read or change another's data.
11. **Fast enough.** A week of 100 parts on 40 pieces is planned in under a minute, with progress shown and a cancel button.

## Not in version one
Machine code (NC), bevels, lead-ins and common-line cutting, bar and tube, automatic reading of handwriting, links to ERP systems, and automatic ordering from suppliers.
