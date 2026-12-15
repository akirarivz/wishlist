# ADR-0005: Account wheels and registration profile

The requested Figma auth flow replaces the earlier native PIN fields and repeat-PIN field. We use four accessible spinbuttons in one credentials sheet, then a date sheet and an avatar sheet for registration. Sign-in uses only the credentials sheet. The selected PIN is displayed, as requested.

We preserve the existing Supabase Auth and `wishlist_profile` RPC. The existing `people.birthday` and `people.avatar_url` columns and image bucket suffice; no migration is needed. Generated gradient avatars are flattened to PNG so the current avatar renderer, public directory, and storage policy work without new schema. The 0–99 age limit is applied to the registration picker.

This Wishlist subproject remains vanilla JavaScript, and the Figma balloons and generated avatar gradients are scoped exceptions to the root React and monochrome defaults. The sheet otherwise uses the existing semantic CSS variables and account focus behavior. The PIN's small keyspace remains a known constraint of the prior nickname/PIN decision in ADR-0001.
