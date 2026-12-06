vu.game.Consumable = CT.Class({
	CLASSNAME: "vu.game.Consumable",
	consumers: {
		boost: function() {
			var prop, ob = this.opts.boost;
			for (prop in ob)
				this.player.score(prop, ob[prop]);
			this.player.menus.score();
		},
		bounce: function() {
			var per = this.player.person;
			per.shouldFly();
			per.powerjumping = true;
			zero.core.current.adventure.controls.jump(3);
//			this.player.person.doLeap(true);
		}
	},
	consume: function() {
		for (var c in this.consumers)
			this.opts[c] && this.consumers[c]();
		vu.game.dropper.recycle(this.opts.name);
	},
	init: function(opts) {
		this.opts = opts = CT.merge(opts, vu.game.Consumable.consumables[opts.name], {
			boost: null, // { hp: 2, breath: 5 }
			bounce: null
		}, this.opts);
		this.player = zero.core.current.player;
		this.isConsumable = true;
	}
}, zero.core.Thing);

vu.game.Consumable.options = function(arrStyle) {
	var cname, c, cz = vu.game.Consumable.consumables;
	for (cname in cz) {
		c = cz[cname];
		c.name = c;
		c.kind = "consumable";
		c.subclass = vu.game.Consumable;
	}
	return arrStyle ? Object.values(cz) : cz;
};

var P = Math.PI, P8 = P / 8;
vu.game.Consumable.consumables = {
	heart: {
		boost: {
			hp: 5
		},
		sharedmat: true,
		material: {
			color: "#ff0000"
		},
		parts: [{
			coneGeometry: 10,
			position: [-4, 0, 0],
			rotation: [0, 0, P + P8],
			parts: [{
				sphereGeometry: 10,
				position: [0, -10, 0]
			}]
		}, {
			coneGeometry: 10,
			position: [4, 0, 0],
			rotation: [0, 0, P - P8],
			parts: [{
				sphereGeometry: 10,
				position: [0, -10, 0]
			}]
		}]
	},
	spring: {
		bounce: true,
		tubeGeometry: ["spring"]
	}
};

// ... and every food (zero.base.food - their shapes), with what they do (a food without an
// entry here just gives a little hp)
vu.game.Consumable.boosts = {
	"ice cream": { breath: 5 },
	burger: { hp: 5, breath: 5 },
	pizza: { hp: 4, breath: 3 },
	apple: { hp: 3 },
	donut: { breath: 4 },
	soda: { breath: 6 },
	"hot dog": { hp: 4, breath: 2 }
};
zero.base.food.names().forEach(function(name) {
	vu.game.Consumable.consumables[name] = CT.merge({
		boost: vu.game.Consumable.boosts[name] || { hp: 2 }
	}, zero.base.food.get(name));
});