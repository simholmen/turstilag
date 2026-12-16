// Our own symbols for what is out along the paths, in the style of the lucide icons used elsewhere: 24 × 24,
// drawn in the text colour. They are shown as small as 15 px on the map, so few and thick strokes.
// The width is set inside the svg, since .wl-ico sets its own on the svg itself.
const symbol = (body, width = 2.2) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><g stroke-width="${width}">${body}</g></svg>`

export const PARKING = symbol('<path d="M8 21V3.5h5.5a5.25 5.25 0 0 1 0 10.5H8"/>', 3.6)

// Backrest, seat and legs, from the front
export const BENCH = symbol('<path d="M3.5 5.5h17M3.5 10h17M2 15h20M5.5 15v5M18.5 15v5M6.5 5.5V15M17.5 5.5V15"/>')
// A table with a bench on each side, from the end
export const PICNIC_TABLE = symbol('<path d="M5 5.5h14M1.5 12.5h21M9 5.5 5.5 20M15 5.5 18.5 20"/>', 2.4)

// Over a fence
export const STILE = symbol('<path d="M4 12v9.5M12 12v9.5M20 12v9.5M1.5 16.5h21M4 7.5C7 2 15.5 2 18.5 6.5M19.3 2v5h-5"/>')
// Wide stairs up and over, with a handrail
export const STAIR_STILE = symbol('<path d="M2 21v-4h4v-4h4V9h4v4h4v4h4v4M3 11l7-7h4l7 7"/>')
export const GATE = symbol('<path d="M3 3v18M21 3v18M3 7h18M3 17h18M3 17 21 7"/>')
export const DOG = symbol('<g fill="currentColor" stroke="none"><ellipse cx="5" cy="11" rx="2.2" ry="2.8"/><ellipse cx="9.3" cy="6" rx="2.3" ry="3"/><ellipse cx="14.7" cy="6" rx="2.3" ry="3"/><ellipse cx="19" cy="11" rx="2.2" ry="2.8"/><path d="M12 11c3 0 6 4.2 6 7 0 2-1.5 3-3 3-1.2 0-2-.6-3-.6s-1.8.6-3 .6c-1.5 0-3-1-3-3 0-2.8 3-7 6-7z"/></g>')

export const BRIDGE = symbol('<path d="M1.5 17h21M3.5 17C5.5 5 18.5 5 20.5 17M8.5 9.5V17M15.5 9.5V17M4.5 17v4M19.5 17v4"/>', 2.4)
// A plank on two supports over wet ground
export const PLANKS = symbol('<path d="M1.5 8h21M5.5 8v5M18.5 8v5"/><path d="M2 18.5c1.7-2 3.3-2 5 0s3.3 2 5 0 3.3-2 5 0 3.3 2 5 0"/>', 2.8)
export const STAIRS = symbol('<path d="M2.5 20.5h4.8v-5.3h4.7V10h4.7V4.7h4.8"/>', 2.8)
// Two links
export const CHAIN = symbol('<rect x="1.5" y="8" width="11" height="8" rx="4"/><rect x="11.5" y="8" width="11" height="8" rx="4"/>', 2.6)
export const STONES = symbol('<g fill="currentColor" stroke="none"><path d="M3 9.5 5 4.5l5-1 2 3.5-2 4-5 1z"/><path d="m14 5 4.5-1 3.5 4-2 4.5-5-.5-1.8-3.5z"/><path d="m3 16 4.5-2.5 5 1.5.5 4-4 2.5-5-1z"/><path d="m15 15 4-1 3 3-1.5 4-5 .5-1.5-3z"/></g>')
// The end of a pipe, and water
export const PIPE = symbol('<circle cx="12" cy="8.5" r="6"/><path d="M6.6 11h10.8M2 19.5c1.7-2 3.3-2 5 0s3.3 2 5 0 3.3-2 5 0 3.3 2 5 0"/>', 2.6)
export const GRAVEL = symbol('<g fill="currentColor" stroke="none"><circle cx="5" cy="6" r="2.2"/><circle cx="12.5" cy="4.5" r="1.8"/><circle cx="19" cy="7" r="2.3"/><circle cx="8.5" cy="12" r="2.3"/><circle cx="15.5" cy="13" r="2"/><circle cx="4" cy="18" r="1.9"/><circle cx="11.5" cy="19" r="2.2"/><circle cx="19.5" cy="18.5" r="2.2"/></g>')
export const WOOD_CHIPS = symbol('<path d="m3 8 5-3M12 4l6 1.5M4 14l6-1M14 11l5 3M6 20l4-2.5M14 19h6"/>', 3)
export const FINE_GRAVEL = symbol('<g fill="currentColor" stroke="none"><circle cx="4" cy="5" r="1.3"/><circle cx="9.3" cy="5" r="1.3"/><circle cx="14.7" cy="5" r="1.3"/><circle cx="20" cy="5" r="1.3"/><circle cx="6.7" cy="9.7" r="1.3"/><circle cx="12" cy="9.7" r="1.3"/><circle cx="17.3" cy="9.7" r="1.3"/><circle cx="4" cy="14.3" r="1.3"/><circle cx="9.3" cy="14.3" r="1.3"/><circle cx="14.7" cy="14.3" r="1.3"/><circle cx="20" cy="14.3" r="1.3"/><circle cx="6.7" cy="19" r="1.3"/><circle cx="12" cy="19" r="1.3"/><circle cx="17.3" cy="19" r="1.3"/></g>')
// Scissors
export const CLEARING = symbol('<circle cx="5" cy="5.5" r="3"/><circle cx="5" cy="18.5" r="3"/><path d="M7.5 7.5 21.5 19M7.5 16.5 21.5 5"/>', 2.6)
