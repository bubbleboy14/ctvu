vu.base = {
	_: {
		animals: ["pig", "cat", "bulldog", "bunny", "devil", "goblin", "orc", "elf", "dwarf", "hobbit", "troll", "bat", "vlad", "orloc", "animal_ears", "animal_noggin", "animal_jaw"], // (head morphs:
			// a preset clears the ones it doesn't use)
		hairs: { // (as vu.menu.Hair makes them)
			hair: { thing: "Hair", bone: 4 },
			beard: { thing: "Beard", bone: 4 },
			tail: { thing: "Tail", bone: 0 },
			wings: { thing: "Wings", bone: 2, preset: true } // (preset: so the next one can take them off)
		},
		// what the base menu offers besides the presets themselves: one of them at random, or a random anyone (see
		// templates.one.random - no preset at all)
		SURPRISE: "surprise me! (a random preset)",
		RANDOM: "random everything (no preset)",
		// a choice of those (or a preset's name), made a [name, spec] - the name says which, for prompts
		pick: function(choice) {
			var _ = vu.base._, presets = templates.one.person, name;
			if (choice == _.RANDOM)
				return ["random", templates.one.random];
			name = (choice == _.SURPRISE) ? CT.data.choice(Object.keys(presets)) : choice;
			return [name, presets[name]];
		},
		// every spec that might have put something on a character (the presets, and the random one): so the next can
		// take it off
		specs: function() {
			return Object.values(templates.one.person).concat(templates.one.random ? [templates.one.random] : []);
		},
		// eye colors: maps/one/eye_[color].jpg (see harness/morphs/eyes.py) - brown, the original
		eye: color => "/maps/one/" + ((color == "brown") ? "eye_brown_basic" : ("eye_" + color)) + ".jpg",
		blank: function() { // (a mod's, or worn gear's, layout)
			return {
				left: { leg: {}, arm: {}, hand: {} },
				right: { leg: {}, arm: {}, hand: {} },
				spine: {},
				body: {}
			};
		},
		// a preset's variance (see templates.one.person) - each spec, made a value: a roll of one, all the way down. ctx:
		// what this roll's named ones ($as) came out as, for the rest that share them. (_.OMIT: left out)
		OMIT: {},
		spec: v => !!v && typeof v == "object" && !Array.isArray(v) && ["$pick", "$chance", "$range", "$color"].some(k => k in v),
		roll: function(v, ctx) {
			var _ = vu.base._, r, k, d, t, shared = function(fresh) { // (the same draw, for all of an $as)
				if (!v.$as) return fresh();
				if (!(v.$as in ctx)) ctx[v.$as] = fresh();
				return ctx[v.$as];
			}, mix = (a, b, ch) => Math.round(((a >> ch) & 255) + (((b >> ch) & 255) - ((a >> ch) & 255)) * t) << ch;
			ctx = ctx || {};
			if (Array.isArray(v))
				return v.map(x => _.roll(x, ctx)).filter(x => x !== _.OMIT);
			if (!v || typeof v != "object")
				return v;
			if ("$pick" in v) {
				t = shared(Math.random);
				if (v.$weights) { // (eg [3, 1]: the first, three times as often)
					r = t * v.$weights.reduce((a, b) => a + b, 0);
					for (k = 0; k < v.$pick.length - 1 && r >= v.$weights[k]; k++)
						r -= v.$weights[k];
				} else
					k = Math.min(v.$pick.length - 1, Math.floor(t * v.$pick.length));
				return _.roll(v.$pick[k], ctx);
			}
			if ("$chance" in v)
				return (shared(Math.random) < v.$chance) ? _.roll(v.$value, ctx) : ("$else" in v) ? _.roll(v.$else, ctx) : _.OMIT;
			if ("$range" in v) {
				t = shared(Math.random);
				return Math.round((v.$range[0] + (v.$range[1] - v.$range[0]) * t) * 1000) / 1000;
			}
			if ("$color" in v) { // (between two colors - each channel the same way along)
				t = shared(Math.random);
				return mix(v.$color[0], v.$color[1], 16) + mix(v.$color[0], v.$color[1], 8) + mix(v.$color[0], v.$color[1], 0);
			}
			d = {};
			for (k in v) {
				r = _.roll(v[k], ctx);
				if (r !== _.OMIT)
					d[k] = r;
			}
			return d;
		},
		// could a roll of this spec (or plain value) have come out as val? (to take off what a preset put on - eg the
		// next preset over it)
		could: function(spec, val) {
			var _ = vu.base._, a, b, ch;
			if (!_.spec(spec))
				return spec == val;
			if ("$pick" in spec)
				return spec.$pick.some(s => _.could(s, val));
			if ("$chance" in spec)
				return _.could(spec.$value, val) || ("$else" in spec && _.could(spec.$else, val));
			if (typeof val != "number")
				return false;
			if ("$range" in spec)
				return val >= Math.min(...spec.$range) - 0.001 && val <= Math.max(...spec.$range) + 0.001;
			[a, b] = spec.$color; // (each channel, between theirs)
			return [16, 8, 0].every(s => (ch = (val >> s) & 255) >= Math.min((a >> s) & 255, (b >> s) & 255) - 1
				&& ch <= Math.max((a >> s) & 255, (b >> s) & 255) + 1);
		},
		// a block's (or anything's) plain shapes: what its outer $picks and $chances could be (each of those, its own) -
		// so a preset's morphs, eg, can be gone through key by key
		shapes: function(v) {
			var _ = vu.base._;
			if (!_.spec(v))
				return (v && typeof v == "object") ? [v] : [];
			if ("$pick" in v)
				return [].concat(...v.$pick.map(_.shapes));
			if ("$chance" in v)
				return _.shapes(v.$value).concat("$else" in v ? _.shapes(v.$else) : []);
			return [];
		},
		deep: function(over, under) { // (CT.merge(), but all the way down)
			var k, isob = o => !!o && typeof o == "object" && !Array.isArray(o), d = CT.merge(under);
			for (k in over)
				d[k] = (isob(over[k]) && isob(d[k])) ? vu.base._.deep(over[k], d[k]) : over[k];
			return d;
		},
		// gear, minus whatever a preset put there (eg a collar, a pitchfork) - not what the character had anyway
		ungear: function(gear) {
			var _ = vu.base._, strip = function(g, pg) {
				_.shapes(pg).forEach(function(shape) { // (any of what it might have been)
					for (var k in shape) {
						if (_.spec(shape[k]) || !shape[k] || typeof shape[k] != "object")
							g[k] && _.could(shape[k], g[k]) && (g[k] = null);
						else
							g[k] && strip(g[k], shape[k]);
					}
				});
			};
			gear = JSON.parse(JSON.stringify(gear));
			_.specs().forEach(p => p.gear && strip(gear, p.gear));
			return gear;
		},
		// a hair, beard, tail, or wings (val: see templates.one.person): replaces the one that's there, if any
		hairpart: function(kind, val, parent) {
			var _ = vu.base._, v = (typeof val == "string") ? { variety: val } : val,
				name = v.variety, over = CT.merge(v),
				cur = (parent.parts || []).filter(p => p.kind == kind)[0],
				base = (name == "bald") ? { density: 0 } : zero.base.body[kind][name],
				ed = { texture: null, material: ("color" in v) ? { color: v.color } : null };
			delete over.variety;
			delete over.color;
			ed.opts = CT.merge(_.deep(over, base), { name: name, kind: kind }, _.hairs[kind]);
			if (cur) {
				ed.base = null;
				ed.key = cur.key;
			} else {
				ed.modelName = "part";
				ed.parent = parent.key;
			}
			return ed;
		},
		// the edits it takes to put these blocks of a preset into a character
		edits: function(preset, blocks, person) {
			var _ = vu.base._, body = person.body, head = body.parts.filter(p => p.kind == "head")[0],
				edz = [], sets = [], has = b => blocks.includes(b) && b in preset, p = {}, animal, kind, morphs, skin, painted, faced;
			if (has("voice"))
				p.voice = preset.voice;
			if (has("mood"))
				p.mood = CT.merge(preset.mood);
			if (has("mood") || has("vibes"))
				p.vibe = CT.merge(has("mood") && { "default": preset.mood }, has("vibes") && preset.vibes, person.vibe);
			if (has("size"))
				p.mods = CT.merge({
					"default": _.deep(preset.size, _.deep((person.mods || {})["default"], _.blank()))
				}, person.mods);
			if (has("gear"))
				p.gear = _.deep(preset.gear, _.ungear(_.deep(person.gear, { worn: _.blank(), held: {} })));
			if (Object.keys(p).length)
				edz.push(CT.merge({ key: person.key }, p));
			if (has("morphs")) {
				morphs = CT.merge(head.morphs);
				for (animal of _.animals)
					if (morphs[animal])
						morphs[animal] = 0;
				_.specs().forEach(function(pr) { // (nor any other preset's - eg chiseled)
					_.shapes(pr.morphs).forEach(function(shape) {
						for (var m in shape)
							if (morphs[m] && _.could(shape[m], morphs[m]))
								morphs[m] = 0;
					});
				});
				edz.push({ key: head.key, morphs: CT.merge(preset.morphs, morphs) });
			}
			if (has("bodymorphs")) {
				morphs = CT.merge(body.morphs);
				_.specs().forEach(function(pr) { // (likewise - eg curvy)
					_.shapes(pr.bodymorphs).forEach(function(shape) {
						for (var m in shape)
							if (morphs[m] && _.could(shape[m], morphs[m]))
								morphs[m] = 0;
					});
				});
				edz.push({ key: body.key, morphs: CT.merge(preset.bodymorphs, morphs) });
			}
			for (kind in _.hairs)
				if (has(kind))
					edz.push(_.hairpart(kind, preset[kind], ["tail", "wings"].includes(kind) ? body : head));
			if (!("wings" in preset) && has("morphs") && (body.parts || []).some(p => p.kind == "wings" && p.preset)) // (another's)
				edz.push(_.hairpart("wings", "bald", body));
			has("fur") && sets.push([head.key, { fur: preset.fur }]);
			if (has("outfit")) {
				sets.push([body.key, { uvmap: "default", outfit: preset.outfit }]);
				if (body.material && "color" in body.material) // (that'd tint the outfit, and the skin)
					sets.push([body.key, { color: 0xffffff }, "material"]);
			}
			if (has("texture")) {
				edz.push({ key: body.key, texture: null }); // (a chosen one would win)
				sets.push([body.key, { uvmap: "legacy", outfit: false, texture: preset.texture }]);
				if (body.material && "color" in body.material)
					sets.push([body.key, { color: 0xffffff }, "material"]);
			}
			has("bodyfur") && sets.push([body.key, { fur: preset.bodyfur }]);
			if (has("eyes")) // (both: a texture of their own - its stored one cleared, or it'd win)
				(head.parts || []).filter(p => p.kind == "eye").forEach(function(eye) {
					edz.push({ key: eye.key, texture: null });
					sets.push([eye.key, { texture: _.eye(preset.eyes) }]);
				});
			// a face of its own (eg a skull: the head's texture - its own kept aside, as the skin's is, below - and its
			// stored one cleared, or it'd win); another's face off, for a preset without one
			faced = _.specs().some(p => p.face && _.could(p.face, head.texture));
			if (has("face")) {
				faced || sets.push([head.key, { ownface: head.texture || null }]);
				edz.push({ key: head.key, texture: null });
				sets.push([head.key, { texture: preset.face }]);
			} else if (has("morphs") && faced)
				sets.push([head.key, { texture: head.ownface || "/maps/one/head.jpg" }]);
			// (its own skin color's kept aside, for when a preset without one comes along)
			skin = (head.material && "color" in head.material) ? head.material.color : 0xffffff;
			painted = _.specs().some(p => "skin" in p && _.could(p.skin, skin));
			if (has("skin")) {
				painted || sets.push([head.key, { ownskin: skin }]);
				sets.push([head.key, { color: preset.skin }, "material"]);
			} else if (has("morphs") && painted)
				sets.push([head.key, { color: ("ownskin" in head) ? head.ownskin : 0xffffff }, "material"]);
			return { edits: edz, sets: sets }; // (sets: a property or so of a part's opts, or material)
		},
		// (a roll of it: see roll() - each time, its own)
		apply: function(preset, blocks, cb, person) {
			var todo = vu.base._.edits(vu.base._.roll(preset), blocks, person || vu.core._udata.person), next = function() {
				if (todo.edits.length)
					return vu.storage.edit(todo.edits.shift(), next);
				if (!todo.sets.length)
					return cb();
				var [key, vals, prop] = todo.sets.shift();
				vu.storage._set(key, vals, prop, next);
			};
			next();
		},
		reload: function() {
			window.location = location; // oh my, what a hack!
		}
	},
	impconf: function() {
		var data = vu.core._udata, person = data.person;
		CT.modal.choice({
			prompt: "import configuration (mood, vibe, mods, gear, dances, gestures, responses) from whom?",
			data: data.people.filter(function(peep) {
				return peep.name != person.name;
			}),
			cb: function(whom) {
				vu.core.v({
					action: "import",
					from: whom.key,
					to: person.key
				}, vu.base_.reload);
			}
		});
	},
	// for a character about to be made: a preset, whole - a random one, or any in particular - or random everything
	// (_.RANDOM), or none (cb gets its name, or _.RANDOM, or null). closed instead: nothing happens
	welcome: function(name, cb) {
		CT.require("templates.one.person", true);
		var _ = vu.base._, none = "none - keep it basic";
		CT.modal.choice({
			noClose: false,
			prompt: "want to start " + name + " off with a preset - or as anyone at all? (you can change everything later)",
			data: [none, _.SURPRISE, _.RANDOM].concat(Object.keys(templates.one.person)),
			cb: pname => cb((pname == none) ? null : (pname == _.RANDOM) ? pname : _.pick(pname)[0])
		});
	},
	// puts all of a preset (or of random everything: _.RANDOM) into a (new) character - cb gets the person, as it ends up
	dress: function(person, pname, cb) {
		var preset = pname && vu.base._.pick(pname)[1];
		if (!preset)
			return cb(person);
		vu.base._.apply(preset, Object.keys(preset), function() {
			vu.core.z({ action: "json", key: person.key }, cb);
		}, person);
	},
	preset: function() { // (see templates.one.person)
		CT.require("templates.one.person", true);
		var _ = vu.base._, name = vu.core._udata.person.name;
		CT.modal.choice({
			prompt: "which preset? (or a random one - or random everything: anyone at all)",
			data: [_.SURPRISE, _.RANDOM].concat(Object.keys(templates.one.person)),
			cb: function(choice) {
				var [pname, preset] = _.pick(choice), blocks = Object.keys(preset);
				CT.modal.choice({
					prompt: "which parts of " + ((pname == "random") ? "random everything" : ("'" + pname + "'"
						+ ((choice == _.SURPRISE) ? " (picked at random)" : ""))) + " should " + name + " get? (these replace " + name
						+ "'s own - there's no undo! anything you uncheck is left alone.)",
					style: "multiple-choice",
					selections: blocks,
					data: blocks,
					cb: function(picked) {
						picked.length && _.apply(preset, picked, _.reload);
					}
				});
			}
		});
	},
	share: function() {
		var data = vu.core._udata, person = data.person;
		CT.modal.choice({
			prompt: "please select the configuration blocks you wish to share in this basepack. note that some blocks always go with other blocks - e.g. gestures and dances.",
			style: "multiple-choice",
			selections: person.basepack,
			data: ["mood", "vibe", "mods", "gear", "dances", "gestures", "responses"],
			linkages: {
				"mood": ["vibe"],
				"vibe": ["mood"],
				"dances": ["gestures"],
				"gestures": ["dances"],
				"responses": ["mood", "vibe", "mods", "dances", "gestures"]
			},
			cb: function(blocks) {
				vu.storage.edit({
					key: person.key,
					basepack: blocks
				}, vu.base._.reload);
			}
		});
	},
	reorder: function() {
		var data = vu.core._udata, person = data.person;
		CT.modal.prompt({
			prompt: "order your basepacks. higher basepacks are loaded first, so lower basepacks overwrite higher ones.",
			style: "reorder",
			data: person.basepacks,
			rower: function(bp) {
				return CT.dom.div([
					CT.dom.div(bp.label, "big"),
					bp.pack.map(cblock => CT.dom.div(cblock,
						"bordered padded margined inline-block"))
				], "centered");
			},
			cb: function(bps) {
				vu.storage.edit({
					key: person.key,
					basepacks: bps.map(b => b.key)
				}, vu.base._.reload);
			}
		});
	},
	newb: function() {
		var data = vu.core._udata, person = data.person;
		CT.db.get("person", function(pz) {
			var bpkz = person.basepacks.map(bp => bp.key);
			CT.modal.choice({
				prompt: "please select some basepacks",
				style: "multiple-choice",
				data: pz.filter(p => !bpkz.includes(p.key)),
				cb: function(bpz) {
					bpkz = bpkz.concat(bpz.map(bp => bp.key));
					vu.storage.edit({
						key: person.key,
						basepacks: bpkz
					}, vu.base._.reload);
				}
			});
		}, null, null, null, {
			"basepack": { "comparator": "!=", "value": [] }
		});
	},
	delb: function() {
		var data = vu.core._udata, person = data.person,
			bpkz = person.basepacks.map(bp => bp.key), bp;
		CT.modal.choice({
			prompt: "please select the basepacks you wish to remove",
			style: "multiple-choice",
			data: person.basepacks,
			cb: function(bpz) {
				for (bp of bpz)
					CT.data.remove(bpkz, bp.key);
				vu.storage.edit({
					key: person.key,
					basepacks: bpkz
				}, vu.base._.reload);
			}
		});
	},
	bases: function() {
		var data = vu.core._udata, person = data.person;
		if (!person.basepacks.length)
			return vu.base.newb();
		CT.modal.choice({
			prompt: "add, remove, or reorder?",
			data: ["add", "remove", "reorder"],
			cb: function(sel) {
				if (sel == "add")
					return vu.base.newb();
				else if (sel == "remove")
					vu.base.delb();
				else // reorder
					vu.base.reorder();
			}
		});
	},
	edit: function() {
		var data = vu.core._udata, person = data.person,
			choices = ["apply preset / randomize"], ioin = person.basepack.length ? "is" : "is not";
		if (data.people.length > 1) // impconf()
			choices.push("import configuration");
		if (!person.basepacks.length)
			choices.push("register/edit basepack");
		if (!person.basepack.length) // TODO: if basepacks available...
			choices.push("assign/reorder basepacks");
		CT.modal.choice({
			prompt: CT.dom.div([
				CT.dom.div("basepacks and configuration", "bigger centered"),
				"The behavior and appearance of your characters are defined across a variety of configuration blocks, including: mood, vibe, mods, gear, dances, gestures, and responses.",
				"You may freely pass configuration blocks between your characters (see 'import configuration').",
				"Additionally, you have the option of sharing aspects of your characters' configuration as a basepack ('register/edit basepack'), which essentially is a public character configuration.",
				"Alternatively, you may incorporate other basepacks ('assign/reorder basepacks') into your character.",
				"Or start from a preset ('apply preset / randomize'): a ready-made look and temperament - morphs, fur, hair, eyes, outfit, voice, mood, size, gear, etc - copied into your character, for you to tweak from there. Or roll the dice: a random preset, or random everything (anyone at all - a fresh roll each time).",
				"In summary:",
				"- If you have more than one character, you can do a full configuration import.",
				"- If you do not have any basepacks assigned to this character, you can register this character as a basepack (composed of the configuration blocks you select).",
				"- If this character isn't registered as a basepack, you can assign basepacks. Note that order matters, as basepacks lower in the list overwrite overlapping configuration bits of higher-up basepacks.",
				"This character, " + person.name + ", " + ioin + " registered as a basepack."
			], "kidvp"),
			data: choices,
			cb: function(sel) {
				if (sel == "apply preset / randomize")
					vu.base.preset();
				else if (sel == "import configuration")
					vu.base.impconf();
				else if (sel == "register/edit basepack")
					vu.base.share();
				else // assign/reorder basepacks
					vu.base.bases();
			}
		});
	}
};