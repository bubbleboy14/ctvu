vu.game.dropper = {
	_: {
		drops: {},
		droptex: ["what have we here?", "what's this?", "any takers?", "give it a try!"],
		click: function(target, cb) {
			zero.core.click.register(target, () => cb(target));
		},
		drop: function(item) {
			var zc = zero.core, sp = zc.current.sploder;
			item.drop();
			sp.glow(item);
			zc.audio.ux("confetti");
			sp.confettize(item.position());
		},
		filt: function(iname) { // (not held - a held key's thing may still be loading)
			var zc = zero.core, ph = zc.current.person.opts.gear.held, side, held;
			for (side of ["left", "right"]) {
				held = ph && ph[side] && zc.Thing.get(ph[side]);
				if (held && held.name == iname)
					return false;
			}
			return !(iname in vu.game.dropper._.drops);
		},
		item: function(name, kind) { // ad-hoc keys?
			return vu.core.options.get(kind)[name];
		},
		names: function(kind, variety) {
			return vu.core.options.names(kind, variety).filter(vu.game.dropper._.filt);
		}
	},
	log: function(msg) {
		CT.log("dropper: " + msg);
	},
	check: function() {
		var zc = zero.core, zcc = zc.current,
			pbod = zcc.person.body, iname, item;
		for (iname in vu.game.dropper._.drops) {
			item = zcc.room[iname];
			if (item && zc.util.touching(pbod, item, 100))
				return item;
		}
	},
	upstate: function(kind) {
		var zcc = zero.core.current, per = zcc.person,
			state = zcc.adventure.state;
		if (kind == "held")
			state.inventory.gear.held = per.opts.gear.held;
		else
			state.inventory.gear.worn = per.opts.gear.worn;
		zcc.adventure.upstate();
	},
	get: function(item) {
		var zc = zero.core, zcc = zc.current, per = zcc.person,
			cam = zc.camera, cangle = cam.current,
			state = zcc.adventure.state, msg = "you get a " + item.name;
		per.get(item, function() {
			cam.angle(cangle);
			vu.game.util.text(msg);
			state.story.push(msg);
			delete state.scenes[zcc.scene.name].items[item.name];
			vu.game.dropper.upstate(item.opts.kind);
		});
	},
	clear: function() { // anything else?
		vu.game.dropper._.drops = {};
	},
	recycle: function(name) {
		delete this._.drops[name];
	},
	itemize: function(item, dropper, postbuild) {
		var d = vu.game.dropper, _ = d._, scene = zero.core.current.scene;
		d.item(item, i => _.click(i, scene.menus.item), postbuild);
		if (dropper) {
//			scene.state.scenes[scene.name].items[item.name] = item;
			_.drops[item.name] = item;
		}
	},
	item: function(iopts, onbuild, postbuild) {
		return zero.core.current.room.attach(CT.merge(iopts, {
			onbuild: function(item) {
				item.setBounds();
				onbuild(item);
				postbuild && postbuild(item);
			}
		}, vu.game.dropper._.item(iopts.name, iopts.kind)));
	},
	drop: function(position, kind, variety, name) {
		var d = vu.game.dropper, _ = d._;
		kind = kind || "held";
		name = name || CT.data.choice(_.names(kind, variety));
		if (!name)
			return d.log("aborting drop - no undropped items");
		d.log("dropping " + name);
		d.itemize({
			name: name,
			kind: kind,
			description: CT.data.choice(_.droptex),
			position: [position.x, position.y, position.z]
		}, true, _.drop);
	},
	// treasure: "consumable" (a random one), a consumable's name (eg "burger"), or a held item's
	treasure: function(position, treasure) {
		var d = vu.game.dropper;
		if (treasure == "consumable")
			d.drop(position, treasure);
		else if (vu.game.Consumable.consumables[treasure])
			d.drop(position, "consumable", null, treasure);
		else
			d.drop(position, "held", null, treasure);
	},
	// a treasure (see treasure()) inside a container (a fridge, microwave, oven - see
	// zero.core.Appliance.stowPosition()) - no drop, no confetti: it's just in there, to get
	stash: function(app, treasure) {
		var d = vu.game.dropper, _ = d._, kind = "consumable", name, pos;
		if (treasure && treasure != "consumable") {
			name = treasure;
			if (!vu.game.Consumable.consumables[treasure])
				kind = "held";
			if (name in _.drops)
				return d.log("aborting stash - " + name + " is already out");
		} else
			name = CT.data.choice(_.names(kind));
		if (!name)
			return d.log("aborting stash - no undropped items");
		d.log("stashing " + name + " in " + app.name);
		pos = app.stowPosition();
		d.itemize({
			name: name,
			kind: kind,
			description: CT.data.choice(_.droptex),
			position: [pos.x, pos.y, pos.z]
		}, true);
	}
};

zero.core.current.dropper = vu.game.dropper.drop;