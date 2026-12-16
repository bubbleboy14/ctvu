// worlds - pre-stitched zones (see ctone's js/worlds/: zones, one per environment, and two-way
// doors between them). the zone builder's "import world" (link()) lists them (core.config.ctvu.
// loaders.worlds); picking one shows the import plan (plan()), and, on approval, carries it out:
// - zones: each of the world's environments gets a zone (a Room) - the importer's own that already
//   has this world's doors in it, else their first on that environment, else a new one
// - doors: each link end is a flat portal furnishing, tagged (opts.world, opts.worldDoor) so a
//   re-import finds it again: added if it's missing, synced if it differs from the template
//   (wall, position, size, texture, material, block, concealed - its opts are reset to the template's) - the user's own
//   portals are left alone
// - links: each end's outgoing Portal targets the other end (added, or retargeted)
vu.build.world = {
	_: {
		synced: ["kind", "name", "wall", "position", "planeGeometry", "texture", "material", "block", "concealed"], // (a door's opts that the template sets)
		load: function(wkey) {
			return CT.require("worlds." + wkey, true);
		},
		tag: function(link, end) { // (a door's id - its link's name and end: eg apartment-suite.a)
			return link.name + "." + end;
		},
		ends: function(world) { // each link's two ends, as doors: { tag, otag, zone, ozone, opts }
			var _ = vu.build.world._, ez = [], names = {}, dname = function(zone, ozone) {
				// door_<the other zone> - numbered from a zone's second door to the same zone on: eg
				// door_backhalls, door_backhalls2 (links keep their order, so a door's name won't
				// change as more links are added)
				var n = "door_" + ozone;
				names[zone] = names[zone] || {};
				names[zone][n] = (names[zone][n] || 0) + 1;
				return names[zone][n] > 1 ? n + names[zone][n] : n;
			};
			world.links.forEach(function(link) {
				["a", "b"].forEach(function(end) {
					var me = link[end], them = link[end == "a" ? "b" : "a"];
					ez.push({
						tag: _.tag(link, end),
						otag: _.tag(link, end == "a" ? "b" : "a"),
						zone: me.zone,
						ozone: them.zone,
						opts: CT.merge({
							kind: "portal",
							name: dname(me.zone, them.zone),
							wall: me.wall,
							position: me.position
						}, me.opts, world.door)
					});
				});
			});
			return ez;
		},
		door: function(room, wkey, tag) { // the room's door (furnishing json) for this end, if any
			return room && room.objects.filter(function(o) {
				return o.world == wkey && o.worldDoor == tag;
			})[0];
		},
		room: function(wkey, zone) { // the user's zone for this world's zone (see above) - or none
			var rooms = vu.storage.get("rooms").filter(r => r.environment == zone.environment);
			return rooms.filter(function(r) {
				return r.objects.some(o => o.world == wkey);
			})[0] || rooms[0];
		},
		differs: function(door, opts) { // which synced opts differ (the door's vs the template's)
			return vu.build.world._.synced.filter(function(k) {
				return JSON.stringify(door[k]) != JSON.stringify(opts[k]);
			});
		},
		// the import plan: [{ text, act(next) }] - the steps, in order (zones, then doors, then links)
		steps: function(wkey, world) {
			var _ = vu.build.world._, steps = [], rooms = {}, doors = {}, zid, zone, room;
			for (zid in world.zones) {
				zone = world.zones[zid];
				room = rooms[zid] = _.room(wkey, zone);
				if (room)
					steps.push({ text: zid + ": your zone \"" + room.name + "\"" });
				else {
					steps.push({
						text: zid + ": a new zone, \"" + (zone.name || zid) + "\" (" + zone.environment + ")",
						act: function(zid, zone) {
							return function(next) {
								vu.core.v({
									action: "room",
									name: zone.name || zid,
									environment: zone.environment,
									cameras: vu.builders.zone._.starter.cameras,
									owner: user.core.get("key")
								}, function(r) {
									r.objects = r.objects || [];
									r.portals = r.portals || [];
									rooms[zid] = r;
									vu.storage.get("rooms").push(r);
									(vu.storage.get("allrooms") || []).push(r);
									CT.data.add(r);
									next();
								});
							};
						}(zid, zone)
					});
				}
			}
			_.ends(world).forEach(function(end) {
				var door = _.door(rooms[end.zone], wkey, end.tag), diff = door && _.differs(door, end.opts),
					where = end.zone + " (" + end.opts.name + ")";
				doors[end.tag] = door;
				if (door && !diff.length)
					return steps.push({ text: "door: " + where + " - already there" });
				steps.push({
					text: "door: " + where + " - " + (door ? "sync " + diff.join(", ") : "add"),
					act: function(next) {
						var room = rooms[end.zone], cur = _.door(room, wkey, end.tag),
							eopts = cur ? { key: cur.key } : {
								modelName: "furnishing",
								parent: room.key
							};
						eopts.opts = CT.merge(end.opts, { world: wkey, worldDoor: end.tag });
						vu.storage.edit(eopts, function(furn) {
							furn.portals = cur ? cur.portals : (furn.portals || { incoming: [] }); // (a synced door's links: as they were)
							if (cur)
								CT.data.remove(room.objects, cur);
							room.objects.push(furn);
							doors[end.tag] = furn;
							next();
						});
					}
				});
			});
			_.ends(world).forEach(function(end) {
				var door = doors[end.tag], odoor = doors[end.otag],
					out = door && door.portals && door.portals.outgoing,
					where = end.zone + " -> " + end.ozone;
				if (out && odoor && out.target == odoor.key)
					return steps.push({ text: "link: " + where + " - already there" });
				steps.push({
					text: "link: " + where + " - " + (out ? "retarget" : "add"),
					act: function(next) {
						var d = doors[end.tag], od = doors[end.otag], og = d.portals.outgoing,
							pdata = og ? { key: og.key } : { modelName: "portal", source: d.key };
						pdata.target = od.key;
						vu.storage.edit(pdata, function(p) {
							d.portals.outgoing = p;
							od.portals = od.portals || { incoming: [] };
							od.portals.incoming = od.portals.incoming.filter(i => i.key != p.key).concat([p]);
							next();
						});
					}
				});
			});
			return steps;
		},
		run: function(steps, cb) {
			var todo = steps.filter(s => s.act), next = function() {
				var step = todo.shift();
				step ? step.act(next) : cb();
			};
			next();
		}
	},
	link: function() {
		return CT.dom.link("import world", vu.build.world.select);
	},
	select: function() {
		var _ = vu.build.world._, wz = core.config.ctvu.loaders.worlds || [];
		if (!wz.length)
			return alert("no worlds to import!");
		CT.modal.choice({
			prompt: "import which world?",
			data: wz.map(function(wkey) {
				var world = _.load(wkey);
				return { name: world.name || wkey, wkey: wkey, world: world };
			}),
			cb: w => vu.build.world.plan(w.wkey, w.world)
		});
	},
	plan: function(wkey, world) {
		var _ = vu.build.world._, steps = _.steps(wkey, world),
			todo = steps.filter(s => s.act).length, mod;
		mod = CT.modal.modal(CT.dom.div([
			CT.dom.div("import \"" + (world.name || wkey) + "\"", "biggest bold"),
			world.blurb && CT.dom.div(world.blurb, "italic"),
			CT.dom.div("the plan:", "bold mt5"),
			steps.map(s => CT.dom.div(s.text, s.act ? "bold" : "gray")),
			todo ? CT.dom.button("import", function() {
				mod.hide();
				_.run(steps, function() { // (and the zone you're in, rebuilt - it may have new doors)
					var zb = vu.builders.zone._, cur = zb.opts;
					alert("imported " + (world.name || wkey) + "!");
					zb.set(vu.storage.get("rooms").filter(r => r.key == cur.key)[0] || cur);
				});
			}) : CT.dom.div("(nothing to do - all synced up)", "italic mt5")
		], "padded"));
	}
};
