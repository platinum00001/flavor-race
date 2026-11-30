# Water Street map (Flavor Race, third map option)

Illustrated map of the Woods Hole village core: Water Street, Eel Pond and the drawbridge, Luscombe Ave, Railroad Ave, the Steamship Authority terminal and Great Harbor.

- `water-street-map-full.png`: full-res art, 2560 x 3520 (2x game base)
- `water-street-map.jpg`: 1x game base, 1280 x 1760
- `tiles/ws_r_c.jpg`: 1024 px hi-res tiles that load when you zoom in
- `buildings/*.png`: keyed restaurant portraits, plus the ferry and Nobska sprites (generated in ink and gouache)
- `src/*.jpg`: the original generated images on a white background
- `refs/`: local reference photo crops. Gitignored, not redistributed.

The map is rebuilt with `python3 tools/build_ws.py`. That script writes the art, the tiles and `js/mapdata_ws.js`. `tools/ws_key.py` re-keys the sprites.

How the geography is built: OpenStreetMap streets, shoreline, docks and footprints, using the same projection as the Classic map. Coordinates are `ws = ((classic_x - 1040) * 4, (classic_y - 560) * 4)`. Graph node ids match Classic, so game state carries across maps.

All type is set in code. Labels, plates, the title, compass and scale bar contain no AI-generated text.
