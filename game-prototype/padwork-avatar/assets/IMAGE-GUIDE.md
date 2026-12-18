# Training Mode image assets
All 20 prototype image files: 12 original atlas WebPs and 8 pad-holder stills (neutral, left, right and low for each trainer), extracted without recompression.

For an individual move, use clips[moveId][male|female] in moves/comparison-data.json. Each seq entry maps to a frames record (file, x, y, anchorX, designHeight, flip). Crop a 256 x 448 cell. Keep the original anchor, scale, per-frame timing, mirror flag and ground line at source y=420. comparison-data.json mirrors the player JavaScript manifest. No source footage is included.
