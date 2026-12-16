// Plain labels, kept out of the client component so server pages can read them too.
export const TRIGGERS: Record<string, string> = { stage: "A lead enters a stage", reply: "A lead replies to a DM", quiet: "A lead goes quiet after your DM", deal: "A deal is created", sale: "A creator makes a sale" };
export const ACTIONS: Record<string, string> = { follow_up: "Add a follow-up", move_stage: "Move the lead to a stage", note: "Add a note to the timeline" };
