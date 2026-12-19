vu.build.elect = {
	_: {
		nodes: {},
		up: function() {
			var ro = vu.build.elect._.opts();
			vu.storage.setOpts(ro.key, { electrical: ro.electrical, fixtures: ro.fixtures });
		},
		prup: function(tar, prop) {
			var _ = vu.build.elect._, toz = tar.opts;
			_.item(toz)[prop] = toz[prop];
			_.up();
		},
		opts: function(sub) {
			var opts = zero.core.current.room.opts;
			return sub ? opts[sub] : opts;
		},
		eopts: function(sub) {
			var opts = vu.build.elect._.opts("electrical");
			return sub ? opts[sub] : opts;
		},
		aopts: function(sub) {
			var opts = vu.build.elect._.eopts("appliances");
			return sub ? opts[sub] : opts;
		},
		eitem: function(kind, index) {
			return vu.build.elect._.aopts(kind).parts[index];
		},
		fopts: function(sub) {
			var opts = vu.build.elect._.opts("fixtures");
			return sub ? opts[sub] : opts;
		},
		item: function(toz) { // electrical.appliances{} or fixtures{} part, per toz.fixture
			var _ = vu.build.elect._;
			return toz.fixture ? _.fopts(toz.kind).parts[toz.index] : _.eitem(toz.kind, toz.index);
		},
		circ: function(circs, canRemove) {
			var zc = zero.core, vb = vu.build, _ = vb.elect._, saveUp = function() {
				_.up();
				vb.core.getSel().circuits.update();
				zc.Appliance.initCircuits(_.eopts("circuits"));
			};
			return CT.dom.div(Object.keys(circs).map(function(c) {
				return CT.dom.div([
					canRemove && CT.dom.link("-", function() {
						if (!confirm("really remove this circuit?")) return;
						delete circs[c];
						saveUp();
					}, null, "right red"),
					CT.dom.link("+", function() {
						CT.modal.prompt({
							prompt: "what's the new circuit called?",
							cb: function(cname) {
								circs[c][cname] = {};
								saveUp();
							}
						});
					}, null, "right green"),
					c,
					CT.dom.div(_.circ(circs[c], true), "tabbed")
				]);
			}), "bordered");
		},
		app: function(app) {
			var vb = vu.build, lec = vb.elect, _ = lec._, saveUp = function(prop, refresher) {
				_.prup(app, prop);
				refresher && refresher();
			}, vbc = vb.core, aoz = app.opts, k = aoz.kind, isbulb = k == "bulb",
				isgate = k == "gate", rdim = isbulb ? "x" : "y", cont;
			cont = [
				CT.dom.br(),
				vbc.name(app),
				!aoz.fixture && vbc.circuit(app, function(circ) { // fixtures are unpowered
					saveUp("circuit");
					app.plug(circ);
				}),
				vbc.level(app, function(yval) {
					aoz.position[1] = yval;
					saveUp("position");
				}),
				vbc.rot(app, rdim, function(rval) {
					aoz.rotation[isbulb ? 0 : 1] = rval;
					saveUp("rotation");
				}, isgate)
			];
			if (isbulb) {
				cont.push(vu.core.ranger("intensity", function(intensity) {
					intensity = parseInt(intensity) / 100;
					aoz.intensity = intensity;
					app.setIntensity();
					saveUp("intensity");
				}, 0, 100, aoz.intensity * 100, 1));
				cont.push(vu.core.ranger("invariance", function(invariance) {
					invariance = parseInt(invariance);
					aoz.invariance = invariance;
					saveUp("invariance");
				}, 2, 20, aoz.invariance, 1));
				cont.push(vu.core.ranger("flickRate", function(flickRate) {
					flickRate = parseInt(flickRate);
					aoz.flickRate = flickRate;
					saveUp("flickRate");
				}, 0, 10, aoz.flickRate, 1));
				cont.push(CT.dom.div([
					"color",
					vu.color.selector(app, "color", null, function(color) {
						aoz.color = color;
						saveUp("color");
					})
				], "topbordered margined padded"));
			} else if (k == "panel")
				cont.push(lec.controls.panel(app, saveUp));
			else if (k == "carpentry") // a look (its variety's the kind of furniture)
				cont.push(vbc.styler(app, () => saveUp("style")), vbc.styler(app, () => saveUp("wear"), "wear"));
			else if (CT.module("templates.one.appliance")[k]) { // has varieties (not eg carpentry - whose variety is what kind of furniture - or mirror)
				cont.push(vbc.vtemplate(app, () => saveUp("variety", app.rebuild)));
				// TODO: elevator targets[]; gate width/height/door{}; computer programs{}?
				if (isgate)
					cont.push(vbc.opener(app, () => saveUp("opener")));
				else if (k == "computer")
					cont.push(vbc.screensaver(app, () => saveUp("screenSaver", app.start)));
			}
			return cont;
		},
		nkey: function(cat, fixture) {
			return (fixture ? "fixture:" : "") + cat;
		},
		doadd: function(cat, opts, fixture) {
			var _ = vu.build.elect._, r = zero.core.current.room,
				athing = r[fixture ? "addFix" : "addElec"](cat, opts),
				cont = _.nodes[_.nkey(cat, fixture)];
			athing.onReady(() => CT.dom.addContent(cont, _.app(athing)));
			r[fixture ? "fixBase" : "elecBase"](cat).parts.push(opts || {});
			_.up();
		},
		adder: function(cat, fixture) {
			var vb = vu.build, _ = vb.elect._, toa = CT.module("templates.one.appliance");
			if (cat == "carpentry") // fixture carpentry - pick the kind of furniture (then its look - see the style control)
				return vu.core.options.prompt("variety", Object.keys(zero.base.carpentry),
					sel => _.doadd(cat, { variety: sel }, fixture));
			if (cat == "planter") // a potted plant - pick the plant (see zero.core.Flora.Planter)
				return vu.core.options.prompt("plant", ["houseplant", "flowerpot", "ficus"],
					sel => _.doadd(cat, { plant: sel }, fixture));
			if (cat == "aquarium") // a fish tank or a fishbowl (see zero.core.Fauna.Aquarium)
				return vu.core.options.prompt("shape", ["tank", "bowl"],
					sel => _.doadd(cat, (sel == "bowl") ? { shape: "bowl" } : null, fixture));
			if (cat == "paperroll") // toilet paper or paper towels (see zero.core.PaperRoll)
				return vu.core.options.prompt("paper", ["toilet", "towel"],
					sel => _.doadd(cat, { paper: sel }, fixture));
			if (!toa[cat]) // panel or bulb
				return _.doadd(cat, null, fixture);
			vu.core.options.prompt("variety", Object.keys(toa[cat]),
				sel => _.doadd(cat, { variety: sel }, fixture));
		},
		apps: function(cat, fixture) { // fixture: list (and add to) fixtures{} instead
			var _ = vu.build.elect._, r = zero.core.current.room,
				anames = Object.keys(r[cat] || {}).filter(a => !r[a].opts.fixture == !fixture),
				cont = _.nodes[_.nkey(cat, fixture)] = CT.dom.div(anames.map(a => _.app(r[a])));
			return CT.dom.div([
				CT.dom.button("add", () => _.adder(cat, fixture), "right"),
				cat,
				cont
			], "topbordered pv10");
		}
	},
	controls: {
		button: function(butt, cb) { // [{appliance,order}]
			var swapper = CT.dom.link(null, function() {
				vu.build.core.appliance(function(appliance, order) {
					butt.appliance = appliance;
					butt.order = order;
					swapper.refresh();
					cb();
				});
			}, null, "block");
			swapper.refresh = function() {
				CT.dom.setContent(swapper, butt.appliance + " : " + JSON.stringify(butt.order));
			};
			swapper.refresh();
			return swapper;
		},
		flipper: function(item, cb) { // [{circuit}]
			return vu.build.core.circuit(item, cb, true);
		},
		strip: function(pan, kind, cb) {
			var cber = () => cb(kind), adder = function(item) {
				pan.opts[kind].push(item);
				pan.refresh();
				cber();
			}, cons = vu.build.elect.controls, kinder = cons[kind] || cons.flipper,
				toggler = item => kinder(item, cber);
			return CT.dom.div([
				CT.dom.button("add", function() {
					if (kind == "button") {
						vu.build.core.appliance(function(appliance, order) {
							adder({ appliance: appliance, order: order });
						});
					} else { // switch/lever
						CT.modal.choice({
							prompt: "what circuit?",
							data: Object.keys(zero.core.Appliance.circuitry),
							cb: function(circ) {
								adder({ circuit: circ });
							}
						});
					}
				}, "right"),
				kind,
				pan.opts[kind].map(toggler)
			], "clearnode");
		},
		panel: function(pan, cb) {
			var n = CT.dom.div(), fullCb = function(kind) {
				n.refresh();
				cb(kind);
			}, strip = vu.build.elect.controls.strip;
			n.refresh = function() {
				CT.dom.setContent(n, pan.kinds.map(k => strip(pan, k, fullCb)));
			};
			n.refresh();
			return n;
		}
	},
	posup: function(target) {
		vu.build.elect._.prup(target, "position");
	},
	circuits: function() {
		var vb = vu.build, _ = vb.elect._,
			sel = vb.core.getSel().circuits = CT.dom.div();
		sel.update = function() {
			CT.dom.setContent(sel, _.circ(_.eopts("circuits")));
		};
		return CT.dom.div([
			"circuits",
			sel
		], "topbordered pv10");
	},
	appliances: function() {
		var vb = vu.build, lec = vb.elect, avz = zero.core.Appliance.varieties,
			sel = vb.core.getSel().appliances = CT.dom.div();
		sel.update = function() {
			CT.dom.setContent(sel, avz.map(cat => lec._.apps(cat))); // (not map(apps) - its index arg would land in apps()'s fixture param)
		};
		return CT.dom.div([
			"appliances",
			sel
		], "topbordered pv10");
	},
	fixtures: function() { // unpowered built-ins (sinks, toilets, doors, carpentry) - environment.fixtures{}
		var vb = vu.build, lec = vb.elect, fxz = zero.core.Room.prototype._fixtures,
			sel = CT.dom.div(), selz = vb.core.getSel();
		selz.fixtures = sel;
		sel.update = function() {
			CT.dom.setContent(sel, [
				"Fixtures",
				fxz.map(f => lec._.apps(f, true))
			]);
		};
	},
	electrical: function() {
		var vb = vu.build, lec = vb.elect, sel = CT.dom.div([
			"Electrical",
			lec.circuits(),
			lec.appliances()
		]), selz = vb.core.getSel();
		selz.electrical = sel;
		sel.update = function() {
			selz.circuits.update();
			selz.appliances.update();
		};
	}
};