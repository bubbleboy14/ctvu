vu.builders.Gear = CT.Class({
	CLASSNAME: "vu.builders.Gear",
	initMain: function() {
		var p = zero.core.current.person;
		p.opts.gear.worn = {};
		p.opts.gear.held = {};
		this.loadMain();
	},
	loadMain: function() {
		this.setItem("gear", "worn", true);
		CT.dom.setContent(this._.selectors.held,
			["right", "left"].map(this.hmodder));
	},
	builtin: function(key) { // (procedural gear - eg a character preset's: there's nothing in the db to look up, adjust, or delete)
		return key.startsWith("procedural.");
	},
	canClear: function(modpart) {
		if (!confirm("really?")) return false;
		for (var sub in modpart)
			if (modpart[sub] && !this.builtin(modpart[sub]))
				vu.storage.edit(modpart[sub],
					null, "delete", "key");
		return true;
	},
	swapper: function(modpart, gtype, part, side, sub) {
		var per = zero.core.current.person,
			peritem = this._.peritem, n = CT.dom.div(), builtin = this.builtin;
		var set = function(livepart) {
			if (livepart.target || !livepart.opts) livepart = null; // is click event (or built-in gear)
			vu.media.prompt.thing(function(fullp) {
				modpart[part] && per.ungear(modpart[part]);
				modpart[part] = fullp.key;
				per.gear(per.opts.gear); // (just the new part - the rest are on already: see Body.gear())
				peritem("gear", per.opts.gear);
				up();
			}, (gtype == "held") ? "held" : ("worn_" + part),
//				("worn_" + ((sub == "hand") ? "finger" : part)),
				livepart, side, sub, null, zero.core.Hand.fingers.includes(part) && "worn_finger");
		};
		var adjusters = function(livepart, upthing) {
			var varieties = ["position", "rotation", "scale"], lopts = livepart.opts;
			upthing || varieties.push(lopts.fzreen ? "fzn video stream" : "texture");
			CT.modal.choice({
				data: varieties,
				cb: function(variety) {
					if (variety == "texture") {
						return vu.media.swapper.texture(livepart, function(tx) {
							vu.storage.setOpts(lopts.key, {
								texture: tx
							});
						}, true);
					}
					if (variety == "fzn video stream") {
						return CT.modal.prompt({
							prompt: "please enter the name of your fzn video stream",
							cb: function(fchan) {
								var vopts = {
									video: "fzn:" + fchan
								}, chweaks = {};
								chweaks[lopts.fzreen] = vopts;
								livepart[lopts.fzreen].update(vopts);
								vu.storage.setOpts(lopts.key, {
									chweaks: chweaks
								});
							}
						});
					}
					vu.media.prompt.adjusters(function(upobj) {
						vu.storage.setOpts(lopts[upthing
							? "thing_key" : "key"], upobj);
					}, livepart, variety);
				}
			});
		};
		var adjust = function(livepart) {
			var lowners = livepart.opts.owners;
			if (lowners && lowners.includes(user.core.get("key"))) {
				CT.modal.choice({
					prompt: "adjust base (thing) or just this instance (part)?",
					data: ["part", "thing"],
					cb: function(resp) {
						adjusters(livepart, resp == "thing");
					}
				});
			} else
				adjusters(livepart);
		};
		var up = function() {
			if (modpart[part]) {
				var bi = builtin(modpart[part]), show = function(fullp) {
					CT.dom.setContent(n, CT.dom.link(fullp.name, function() {
						CT.modal.choice({
							data: bi ? ["swap", "remove"] : ["swap", "adjust", "remove"],
							cb: function(eopt) {
								if (eopt == "remove") {
									if (!confirm("really?")) return;
									per.ungear(modpart[part]);
									bi || vu.storage.edit(modpart[part], null, "delete", "key");
									modpart[part] = null;
									peritem("gear", per.opts.gear);
									up();
								} else if (bi)
									set({}); // (a new part, in its place)
								else {
									var live = per.body.gearmap[modpart[part]];
									if (!live) // (still loading - swap would make a new part, orphaning this one)
										return alert("still loading - try again in a moment");
									((eopt == "swap") ? set : adjust)(live);
								}
							}
						});
					}));
				};
				bi ? show({ name: modpart[part].split(".")[2] }) : CT.db.one(modpart[part], show, "json");
			} else
				CT.dom.setContent(n, CT.dom.link("add", set));
		};
		up();
		return n;
	},
	modder: function(sname, sitem, val, side, sub, part, axis, modpart) {
		return CT.dom.div([
			part,
			this.swapper(modpart, sitem, part, side, sub)
		], "bordered padded margined round");
	},
	hmodder: function(side) {
		var mp = zero.core.current.person.opts.gear.held,
			n = this.modder("gear", "held", mp[side],
				side, null, side, null, mp);
		n.classList.add("inline-block");
		return n;
	}
}, vu.menu.Body);

vu.builders.gear = {
	menus: function() {
		vu.builders.gear = new vu.builders.Gear({
			main: "gear",
			secondary: "held",
			impex: false
		});
	}
};