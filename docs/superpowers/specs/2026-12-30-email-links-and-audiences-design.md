# Email links and multi-select audiences

**Why:** admins need to reach several teams in one send, and to put links in emails.

**Behaviour**
- Email editor and saved templates get a link button (add, edit, remove). Reports are unchanged.
- "Send to" is All members, All workers, or Choose groups. Groups combine any number of
  roles, units and people, plus first-timers. Each person gets one email.
- "Leaders" is an entry in the roles list: pastors, admins, department heads, unit leads
  and head ushers (the same leaders "All workers" counts). Not unit assistants or finance heads.
- Picking a unit also reaches its current lead, even if they are not on its roster.
- Sent history lists the groups, e.g. "Leaders, Choir, Media".

**Approaches**
- Chosen: one `GROUPS` audience resolved as a single OR query. No migration; duplicates are impossible.
- Rejected: one send per group. People in two groups would be emailed twice.
- Rejected: only making the unit picker multi-select. Units and roles could not be combined.

**Compatibility:** the API still accepts the old UNIT, ROLE, SPECIFIC and FIRST_TIMERS modes.
