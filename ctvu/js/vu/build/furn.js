vu.build.furn = {
	resizePoster: function(poster, img) {
		var met = img.meta, orig = met && met.original,
			isize = (orig && orig.dims) || (met && met.dims);
		if (!isize) return;
		var w, h, ow = isize.width, oh = isize.height;
		if (ow < oh) {
			w = 100;
			h = 100 * oh / ow;
		} else {
			h = 100;
			w = 100 * ow / oh;
		}
		var upz = {
			planeGeometry: [w, h]
		};
		poster.update(upz);
		vu.storage.setOpts(poster.opts.key, upz);
	},
	poster: function(poster) {
		var vb = vu.build, vbc = vb.core;
		return [
			vbc.unfurn(poster),
			vbc.name(poster),
			vbc.scale(poster),
			vbc.materials(poster),
			vbc.txupper(poster, img => vb.furn.resizePoster(poster, img))
		];
	},
	vidsel: function(scr) {
		var opts = CT.data.get(scr.opts.key);
		return vu.media.selector(opts, "video", function() {
			vu.storage.setOpts(scr.opts.key, {
				video: opts.video
			});
			scr.unvideo();
			opts.video.item && scr.update({ video: opts.video });
		}, true);
	},
	fznsel: function(stream) {
		var opts = CT.data.get(stream.opts.key),
			chan = opts.video && opts.video.slice(4),
			cnode = CT.dom.node(chan, "b");
		return CT.dom.div([
			[
				CT.dom.span("fzn channel:"),
				CT.dom.pad(),
				cnode
			],
			CT.dom.smartField(function(val) {
				cnode.innerHTML = val;
				opts.video = "fzn:" + val;
				vu.storage.setOpts(opts.key, {
					video: opts.video
				});
				val && stream.update({ video: opts.video });
			}, "w1", null, chan)
		], "topbordered padded margined");
	},
	screen: function(scr) {
		var vb = vu.build, vbc = vb.core;
		return [
			vbc.unfurn(scr),
			vbc.name(scr),
			vbc.scale(scr),
			vbc.materials(scr),
			vb.furn.vidsel(scr)
		];
	},
	stream: function(scr) {
		var vb = vu.build, vbc = vb.core;
		return [
			vbc.unfurn(scr),
			vbc.name(scr),
			vbc.scale(scr),
			vbc.materials(scr),
			vb.furn.fznsel(scr)
		];
	},
	mirror: function(mir) {
		var vbc = vu.build.core;
		// no vbc.materials() here - mir.thring.material is a ShaderMaterial (Reflector), so the
		// generic specular/shininess controls don't apply, and color/opacity there persist via
		// vu.storage.setMaterial() (part.material column) while Mirror reads opts.color/opacity
		// directly - wiring that up correctly needs its own control, not this shared one. Frame
		// texture (opts.frame) is similarly left out for now: it's a keyless child part, so
		// vbc.txupper() can't persist against it as-is.
		return [
			vbc.unfurn(mir),
			vbc.name(mir),
			vbc.scale(mir)
		];
	},
	// a sign's text, as the builder writes it: a header line ("# NOTICE"), then a line each - "*" in front: bold, "!":
	// bold and red. (and back - see zero.core.Sign.draw())
	signParse: function(src) {
		var t = { lines: [] };
		src.split("\n").forEach(function(l) {
			l = l.trim();
			if (l.startsWith("#"))
				t.header = { text: l.slice(1).trim() };
			else if (l.startsWith("!"))
				t.lines.push({ text: l.slice(1).trim(), bold: true, color: "#b3170f" });
			else if (l.startsWith("*"))
				t.lines.push({ text: l.slice(1).trim(), bold: true });
			else
				t.lines.push(l);
		});
		while (t.lines.length && !t.lines[t.lines.length - 1]) t.lines.pop(); // (no trailing blanks)
		return t;
	},
	signSource: function(t) {
		if (!t) return "";
		return (t.header ? ["# " + t.header.text] : []).concat((t.lines || []).map(function(l) {
			if (typeof l == "string") return l;
			return (l.bold ? (l.color ? "!" : "*") : "") + l.text;
		})).join("\n");
	},
	// (a new one: what style - then write it, or leave it blank for an image - see sign())
	signsel: function(cb) {
		var bf = vu.build.furn;
		vu.core.options.prompt("style", Object.keys(zero.core.Sign.prototype.styles), function(style) {
			CT.modal.choice({
				prompt: "write it, or put up an image?",
				data: ["write it", "an image"],
				cb: function(how) {
					var opts = {
						thing: "Sign",
						kind: "sign",
						wall: 0,
						style: style,
						name: "sign" + Math.floor(Math.random() * 1000)
					};
					if (how == "an image") // (pick it under Texture - see sign())
						return bf.part(null, "sign", cb, opts);
					CT.modal.prompt({
						prompt: "what's it say? (# a header line, * bold, ! bold and red)",
						isTA: true,
						value: "# NOTICE\n*Keep this door closed",
						cb: function(src) {
							opts.text = bf.signParse(src);
							bf.part(null, "sign", cb, opts);
						}
					});
				}
			});
		});
	},
	sign: function(sign) {
		var vb = vu.build, vbc = vb.core, bf = vb.furn, oz = sign.opts, key = oz.key,
			ta = CT.dom.textArea(null, bf.signSource(oz.text), "w1"),
			styler = CT.dom.link(oz.style, function() {
				vu.core.options.prompt("style", Object.keys(zero.core.Sign.prototype.styles), function(style) {
					CT.dom.setContent(styler, style);
					sign.restyle(style);
					vu.storage.setOpts(key, { style: style });
				});
			});
		ta.rows = 5;
		return [
			vbc.unfurn(sign),
			vbc.name(sign),
			vbc.scale(sign),
			CT.dom.div([
				CT.dom.div([CT.dom.span("style:"), CT.dom.pad(), styler]),
				CT.dom.checkboxAndLabel("tape", sign.taped(), null, null, null, function(cbox) {
					sign.retape(cbox.checked);
					vu.storage.setOpts(key, { tape: cbox.checked });
				})
			], "topbordered padded margined"),
			vu.core.ranger("Askew", function(val) {
				var a = parseFloat(val);
				sign.reaskew(a);
				vu.storage.setOpts(key, { askew: a });
			}, -0.3, 0.3, oz.askew || 0, 0.01),
			CT.dom.div([
				CT.dom.div("Text (# a header line, * bold, ! bold and red - blank for an image)", "small"),
				ta,
				CT.dom.button("redraw", function() {
					var t = ta.value.trim() ? bf.signParse(ta.value) : null;
					vu.storage.setOpts(key, { text: t });
					t ? sign.retext(t) : (oz.text = null);
				})
			], "topbordered padded margined"),
			vbc.txupper(sign)
		];
	},
	furnishing: function(furn) {
		var vbc = vu.build.core, d = [
			vbc.unfurn(furn),
			vbc.name(furn),
			vbc.scale(furn),
			vbc.level(furn),
			vu.core.ranger("Rotation", function(val) {
				var rot = [0, parseFloat(val), 0];
				furn.rotation(rot);
				vu.storage.setOpts(furn.opts.key, {
					rotation: rot
				});
			}, 0, 6, furn.rotation().y)
		];
		furn.opts.material && Object.keys(furn.opts.material).length && d.push(vbc.materials(furn));
		return d;
	},
	elemental: function(el) { // TODO: more specialized controllers for fire/pool
		var d = vu.build.furn.furnishing(el), prop = {
			liquid: "lava",
			plasma: "quenched"
		}[el.opts.state], eopts = {};
		d.push(CT.dom.div(CT.dom.checkboxAndLabel(prop,
			el.opts[prop], null, null, null, function(cbox) {
				eopts[prop] = el.opts[prop] = cbox.checked;
				vu.storage.setOpts(el.opts.key, eopts, () => location.reload()); // meh hacky
			}), "topbordered padded margined"));
		return d;
	},
	playlist: function(sp) {
		var pl = sp.opts.playlist = sp.opts.playlist || [],
			s2n = (s) => CT.dom.div(s.name,
				"bordered padded margined round"),
			plist = CT.dom.div(pl.map(s2n));
		return CT.dom.div([
			CT.dom.button("add", function() {
				vu.media.audio(function(song) {
					pl.push(song);
					vu.storage.setOpts(sp.opts.key, {
						playlist: pl
					});
					plist.appendChild(s2n(song));
				}, "music");
			}, "right"),
			"Playlist", plist
		], "topbordered padded margined");
	},
	swaptions: function(cb) {
		var vswarms = templates.one.vswarm;
		CT.modal.choice({
			prompt: "select a voxel swarm",
			data: Object.keys(vswarms),
			cb: function(vswarm) {
				vu.build.furn.part(null, "swarm", cb, {
					name: vswarm,
					kind: "swarm",
					thing: "Swarm",
					frames: vswarms[vswarm]
				});
			}
		});
	},
	bookcode: function(cb) {
		var burl = zero.core.Book.baseurl;
		CT.modal.prompt({
			prompt: "what's the link?",
			cb: function(url) {
				if (url.startsWith(burl))
					return cb(url.slice(burl.length));
				alert("use an archive.org link - should start with: " + burl);
				vu.build.furn.bookcode(cb);
			}
		});
	},
	booksel: function(cb) {
		CT.modal.choice({
			prompt: "select a color",
			data: zero.core.util.colors,
			cb: function(color) {
				CT.modal.prompt({
					prompt: "what's the book called?",
					cb: function(name) {
						CT.modal.prompt({
							prompt: "who wrote it?",
							cb: function(author) {
								vu.build.furn.bookcode(function(code) {
									cb({
										thing: "Book",
										kind: "book",
										name: name,
										code: code,
										cover: color,
										author: author
									});
								});
							}
						});
					}
				});
			}
		});
	},
	// a tape (see zero.core.Tape) - its title, label color, and what it plays (anything a
	// computer's video program can: see zero.core.util.vidProg())
	tapesel: function(cb) {
		CT.modal.prompt({
			prompt: "what's the tape called?",
			cb: function(name) {
				CT.modal.choice({
					prompt: "what color's its label?",
					data: zero.core.util.colors,
					cb: function(label) {
						zero.core.util.vidProg(function(video) {
							cb({
								thing: "Tape",
								kind: "tape",
								name: name,
								label: label,
								video: video
							});
						}, true);
					}
				});
			}
		});
	},
	// a tool (see zero.core.Tool) - any held item (zero.base.items) with a rest pose
	toolsel: function(cb) {
		var iz = zero.base.items;
		CT.modal.choice({
			prompt: "which tool?",
			data: Object.keys(iz).filter(k => iz[k].rest),
			cb: function(tool) {
				cb({
					thing: "Tool",
					kind: "tool",
					name: tool
				});
			}
		});
	},
	booktions: function(cb) {
		var bf = vu.build.furn;
		bf.booksel(opts => bf.part(null, "book", cb, opts));
	},
	buildings: function(cb) {
		CT.modal.choice({ // TODO: configurize!
			prompt: "which building?",
			data: ["castle", "watchtower"],
			cb: function(building) {
				vu.build.furn.part(null, "building", cb, {
					kind: "building",
					variety: building,
					template: "templates.one.fbx." + building,
					name: building + Math.floor(Math.random() * 1000)
				});
			}
		})
	},
	carp: function(cb) {
		CT.modal.choice({
			prompt: "what kind of furniture?",
			data: Object.keys(zero.base.carpentry),
			cb: function(carp) {
				vu.build.furn.part(null, "carp", cb, {
					thing: zero.core.Shelf.thing(carp), // (Shelving for an ensemble)
					kind: "carpentry",
					variety: carp,
					name: carp + Math.floor(Math.random() * 1000)
				});
			}
		});
	},
	carpbooks: function(carp) {
		var upit = function() {
			vu.storage.setOpts(carp.opts.key, {
				items: carp.opts.items
			});
		}, booker = function(book) {
			var bn = CT.dom.div([
				CT.dom.button("remove", function() {
					carp.removeItem(book);
					bn.remove();
					upit();
				}, "right red"),
				book.name
			], "topmargined padded bordered round");
			return bn;
		}, n = CT.dom.div(carp.opts.items.map(booker));
		return CT.dom.div([
			CT.dom.button("add", function() { // a book, a tape (see tapesel()), or a tool (see toolsel())
				var adder = function(item) {
					n.appendChild(booker(item));
					carp.placeItem(item);
					upit();
				};
				CT.modal.choice({
					prompt: "add a book, a tape, or a tool?",
					data: ["book", "tape", "tool"],
					cb: kind => vu.build.furn[kind + "sel"](adder)
				});
			}, "right"),
			CT.dom.link("Books, Tapes & Tools", carp.closeup),
			n
		], "topbordered padded margined");
	},
	carpentry: function(carp) {
		var vb = vu.build, vbc = vb.core, bf = vb.furn;
		return bf.furnishing(carp).concat([
			CT.dom.div(["style", "wear"].map(prop => vbc.styler(carp, function(val) {
				var up = {};
				up[prop] = val || null; // (null: none - see templates.one.carpentry)
				vu.storage.setOpts(carp.opts.key, up);
			}, prop)), "topbordered padded margined"),
			vbc.txupper(carp)
		], carp.pieces ? [] : [bf.carpbooks(carp)]); // (an ensemble's items are its pieces' - see zero.core.Shelving)
	},
	speaker: function(sp) {
		var bf = vu.build.furn;
		return bf.furnishing(sp).concat([
			bf.playlist(sp)
		]);
	},
	building: function(building) {
		// TODO: add specialized controllers for building
		return vu.build.furn.furnishing(building);
	},
	swarm: function(sw) {
		// TODO: add specialized controllers for swarm
		return vu.build.furn.furnishing(sw);
	},
	book: function(book) {
		// TODO: add specialized controllers for book
		return vu.build.furn.furnishing(book);
	},
	furn: function(furn) {
		var vb = vu.build, fk = furn.opts.kind,
			vm = vb[fk == "portal" ? "port" : "furn"];
		return CT.dom.div(vm[fk](furn), "margined padded bordered round");
	},
	part: function(thing, kind, cb, eoptsopts) {
		var vb = vu.build, vbc = vb.core, selz = vbc.getSel(), eopts = {
			parent: vbc.getOpts("key"),
			modelName: "furnishing"
		}, zccr = zero.core.current.room;
		if (thing) // not required for poster/screen/stream/swarm/book/carpentry
			eopts.base = thing.key;
		if (kind == "poster" || kind == "screen" || kind == "stream") { // TODO: probs do this elsewhere/better!
			eopts.opts = {
				wall: 0,
				planeGeometry: [100, 100] // TODO: should derive from img/video dims
			};
			eopts.opts.name = kind + Math.floor(Math.random() * 1000);
			eopts.opts.kind = kind; // no base necessary...
		} else if (kind == "mirror") {
			eopts.opts = {
				thing: "Mirror", // unlike poster/screen/stream, mirror is a real class, not a plain Thing
				wall: 0
			};
			eopts.opts.name = kind + Math.floor(Math.random() * 1000);
			eopts.opts.kind = kind;
		} else if (kind == "portal") {
			eopts.opts = { wall: 0 };
			if (!thing.key)
				eopts.opts = CT.merge(eopts.opts, thing);
		}
		else if (eoptsopts)
			eopts.opts = eoptsopts;
		if (thing && zccr[thing.name]) {
			eopts.opts = eopts.opts || {};
			if (!eopts.opts.name) {
				var altname = thing.name;
				while (altname in zccr)
					altname += "_";
				eopts.opts.name = altname;
			}
		}
		vu.storage.edit(eopts, function(furn) {
			var f = zccr.addObject(furn, function() {
				vbc.regObj(f);
//					f.setBounds(); // TODO: this should probably be in zero.core.Room
				cb && cb(f);
				selz.controls.update(f);
				selz.furnishings.update();
			});
		});
	},
	selfurn: function(kind, cb) {
		var bf = vu.build.furn;
		if (kind == "building")
			return bf.buildings(cb);
		if (kind == "swarm")
			return bf.swaptions(cb);
		if (kind == "book")
			return bf.booktions(cb);
		if (kind == "carpentry")
			return bf.carp(cb);
		if (kind == "sign")
			return bf.signsel(cb);
		if (kind == "screen" || kind == "stream" || kind == "poster" || kind == "mirror")
			return bf.part(null, kind, cb);
		var options = Object.values(vu.storage.get(kind) || {});
		if (kind == "portal") {
			options = [{
				kind: "portal",
				name: "flat",
				planeGeometry: true
			}].concat(options);
		}
		if (!options.length)
			return alert("add something on the item page!");
		CT.modal.choice({
			data: options,
			cb: function(thing) {
				bf.part(thing, kind, cb);
			}
		});
	},
	furnishings: function() {
		var vb = vu.build, bf = vb.furn, selz = vb.core.getSel();
		selz.furnishings = CT.dom.div();
		selz.furnishings.update = function() {
			CT.dom.setContent(selz.furnishings, [
				CT.dom.button("add", function() {
					CT.modal.choice({
						data: ["furnishing", "carpentry", "mirror", "poster", "sign", "portal", "screen", "stream", "elemental", "speaker", "swarm", "book", "building"],
						cb: bf.selfurn
					});
				}, "up20 right"),
				zero.core.current.room.getObjects().map(bf.furn)
			]);
		};
	}
};