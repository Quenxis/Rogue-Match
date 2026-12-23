// Joint pivots and overlapping ink contours on a 300 × 300 reference square.
// Paths use absolute coordinate pairs. Draw parents first, then their attachments.
// Movement inputs are breathing, weight transfer, occasional gesture, lunge and phase.
// Phaser joint angles are degrees. Feet can stay on the base or pivot with the leg at a contact point.
const body = (x, y, path) => ({ x, y, path });
const joint = (x, y, path, parent = 'body') => ({ x, y, path, parent });
const shin = (x, y, kneeX, kneeY, path) => ({ x, y, knee: [kneeX, kneeY], path });

export const FIGHTER_POSES = {
    hero_sprite: {
        direction: 1, speed: 1.94,
        stance: { sway: 3.3, step: 3.8 },
        base: 'M61 244 L96 244 L95 279 L53 279 Z M142 236 L185 238 L205 270 L139 269 Z',
        coveredBy: { body: ['shield', 'frontBoot', 'sword', 'head'] },
        backing: '#493226',
        parts: {
            rearBoot: shin(83, 248, 100, 207, 'M73 221 L90 191 L117 190 L113 230 L91 252 L72 252 Z'),
            body: body(133, 188, 'M85 95 L95 75 L117 72 L155 75 L166 107 L161 128 L160 143 L161 153 L169 164 L181 181 '
                + 'L184 194 L165 201 L152 199 L149 204 L123 208 L113 210 L103 198 L91 201 L94 181 L109 166 L126 122 Z'),
            frontBoot: shin(161, 239, 169, 201, 'M141 241 L154 199 L155 192 L166 192 L178 185 L190 193 '
                + 'L185 222 L169 241 Z'),
            sword: joint(160, 100, 'M151 79 L181 85 L201 143 L278 201 L275 222 L181 190 '
                + 'L176 170 L163 159 L162 151 L161 141 L159 129 L161 117 L155 111 L155 94 Z'),
            head: joint(137, 92, 'M114 81 L116 36 L165 36 L154 88 L145 101 L130 93 Z'),
            shield: joint(108, 133, 'M49 85 L80 91 L91 94 L106 90 L114 100 L124 109 L140 119 '
                + 'L136 132 L131 147 L121 164 L110 176 L97 188 L87 194 L78 196 L70 197 L48 181 Z')
        },
        move({ body, sword, head, shield }, breath, sway, guard, strike) {
            body.angle = 1.55 * sway + 4 * strike;
            body.y = 188 - 1.7 * breath + 1.6 * guard;
            sword.angle = 3 * breath - 8 * guard - 19 * strike;
            shield.angle = 2.4 * breath + 5.5 * guard - 4 * strike;
            head.angle = -body.angle * 0.6 - 2 * breath + 5 * guard;
        }
    },
    huntress: {
        direction: 1, speed: 2.38,
        stance: { sway: 3.6, step: 3 },
        base: 'M74 241 L108 241 L115 272 L60 275 Z M197 248 L226 245 L241 286 L204 290 Z',
        backing: '#39291e',
        coveredBy: {
            body: ['cape', 'hem', 'thigh', 'bow'],
            cape: ['thigh', 'bow', 'frontBoot'],
            hem: ['thigh', 'bow', 'frontBoot'],
            thigh: ['bow', 'frontBoot']
        },
        parts: {
            rearBoot: shin(94, 245, 87, 205, 'M65 193 L106 186 L108 252 L79 252 Z'),
            body: body(139, 195, 'M94 150 L90 134 L94 84 L132 55 L185 68 L202 98 L199 111 '
                + 'L169 119 L192 148 L184 171 L152 181 L121 184 L112 185 L104 199 L87 216 L63 198 Z'),
            // Both sides of the arrow belong to one fold. The shorter hem trails behind the belt.
            cape: joint(178, 157, 'M170 120 L202 138 L207 148 L214 150 L234 160 L245 165 '
                + 'L251 229 L230 225 L216 191 L202 190 L198 196 L193 201 L177 201 L168 161 Z'),
            hem: joint(140, 185, 'M109 182 L118 177 L153 175 L174 203 L171 212 L148 220 L155 242 L113 233 Z'),
            // Draw the leg over the cloth so the folds can swing behind the knee without opening a gap.
            thigh: joint(154, 174, 'M125 167 L173 158 L184 177 L184 181 L188 193 L191 199 '
                + 'L177 206 L170 210 L152 186 L140 200 L125 185 Z'),
            quiver: joint(116, 87, 'M74 24 L103 24 L125 65 L104 88 L79 66 Z'),
            head: joint(141, 76, 'M111 62 L124 16 L176 21 L172 67 L154 83 L127 76 Z'),
            bow: joint(150, 140, 'M35 158 L92 147 L131 133 L141 121 L155 124 L164 112 L171 116 '
                + 'L206 103 L271 83 L269 119 L219 148 L207 152 L208 158 L217 160 L213 163 L200 162 '
                + 'L196 155 L186 157 L211 198 L220 198 L226 227 L205 209 L206 201 L184 160 L177 166 '
                + 'L165 169 L158 165 L150 173 L156 178 L146 192 L142 190 L145 179 L142 177 L122 184 '
                + 'L99 180 L64 169 L64 183 L36 192 Z'),
            frontBoot: shin(211, 251, 181, 207, 'M169 205 L171 192 L180 193 L189 198 L194 203 L203 203 '
                + 'L224 250 L205 257 L173 231 Z')
        },
        move({ body, head, bow, cape, hem, thigh, quiver }, breath, sway, sight, strike, phase) {
            body.angle = 1.8 * sway + 3.2 * strike;
            body.y = 195 - 1.7 * breath + 2.1 * sight;
            head.angle = -1.6 * breath - 5 * sight - body.angle;
            bow.angle = -1.1 * breath - 1.8 * sight - 3 * strike;
            bow.y = -55 - 1.5 * sight;
            cape.angle = -4.5 * Math.sin(phase - 0.5) - 6 * strike;
            hem.angle = -3.6 * Math.sin(phase - 0.8) - 4.5 * strike;
            // The shin aims at a body-space knee, so this overlay must inherit only the body's rotation.
            thigh.angle = 0;
            quiver.angle = 2 * Math.sin(phase - 0.6) - 2 * strike;
        }
    },
    tex_skeleton: {
        direction: -1, speed: 2.83,
        base: 'M110 200 L139 143 L185 143 L188 161 L196 185 L211 222 L229 278 L88 276 Z',
        backing: '#453426',
        coveredBy: { body: ['head', 'sword', 'shield'] },
        parts: {
            body: body(157, 162, 'M110 145 L121 93 L128 93 L131 96 L140 96 L148 90 L152 84 L152 77 L167 75 '
                + 'L193 65 L211 110 L203 124 L185 121 L182 142 '
                + 'L172 144 L169 148 L155 148 L152 141 L134 142 L131 133 L124 150 Z'),
            // Follow the jawline above the clavicle. Leave the neck vertebrae with the torso.
            head: joint(150, 81, 'M110 33 L172 30 L169 70 L154 76 L154 86 L153 88 L148 91 '
                + 'L144 94 L141 96 L130 96 L128 94 L126 91 L110 88 Z'),
            sword: joint(114, 147, 'M19 219 L75 155 L94 150 L100 134 L123 142 L129 172 '
                + 'L102 188 L105 209 L36 243 L15 238 Z'),
            shield: joint(201, 123, 'M184 128 L224 101 L259 121 L253 208 L207 211 L193 177 L188 155 Z')
        },
        move({ body, head, sword, shield }, breath, sway, rattle, strike, phase) {
            const clack = rattle * Math.sin(phase * 5);
            body.angle = 2 * sway + 0.9 * clack - 5 * strike;
            head.angle = -3 * breath + 4 * clack + 8 * rattle;
            sword.angle = 4 * breath + 7 * rattle + 24 * strike;
            shield.angle = -3.5 * sway + 2.3 * clack + 6 * strike;
        }
    },
    tex_orc: {
        direction: -1, speed: 2.08,
        stance: { sway: 1.2, step: 1.8 },
        base: 'M113 244 L170 241 L177 273 L107 275 Z M221 249 L252 243 L268 282 L220 282 Z',
        backing: '#443222',
        // Keep the knees on the thighs. The leather rims rotate in front of the extended skin.
        coveredBy: {
            body: ['chest', 'fist', 'leadBoot', 'backBoot'],
            chest: ['head', 'fist', 'axe']
        },
        underpaint: {
            chest: [
                ['#28351c', 'M125 144 L143 149 L140 164 L133 167 Z'],
                ['#5b7a39', 'M126 145 L139 149 L139 160 L132 164 Z']
            ],
            body: [
                ['#1e1713', 'M229 174 L236 174 L235 191 L241 199 L237 197 L231 191 Z'],
                ['#191719', 'M130 215 L161 211 L163 228 L132 230 Z M208 217 L237 209 L245 224 L214 236 Z'],
                ['#546e34', 'M135 216 L159 213 L161 226 L138 228 Z M214 219 L235 213 L241 221 L218 234 Z'],
                ['#79994a', 'M137 217 L149 216 L147 227 L139 228 Z M217 221 L233 219 L230 229 L221 232 Z']
            ]
        },
        parts: {
            body: body(148, 218, 'M155 168 L167 163 L209 158 L221 158 L228 169 '
                + 'L232 180 L234 192 L240 198 L238 202 '
                + 'L237 211 L242 220 L232 229 L218 234 L212 222 L203 217 L190 235 L175 222 L171 223 '
                + 'L168 214 L159 215 L162 224 L137 228 L134 216 L127 214 '
                + 'L133 198 L137 181 Z'),
            chest: joint(185, 170, 'M113 140 L125 84 L177 63 L216 63 L233 102 L221 146 L224 165 '
                + 'L211 172 L202 175 L188 177 L184 180 L177 180 L170 176 L158 171 L151 149 '
                + 'L143 164 L137 164 L133 155 Z'),
            leadBoot: shin(151, 247, 148, 218, 'M124 216 L135 216 L137 219 L145 220 L153 219 L159 217 '
                + 'L159 214 L166 214 L171 226 L167 252 L127 252 Z'),
            backBoot: shin(240, 251, 226, 224, 'M209 223 L214 222 L216 225 L224 226 L230 224 L235 220 '
                + 'L238 216 L235 211 L244 210 L254 224 L260 253 L230 258 L209 235 Z'),
            axe: joint(132, 151, 'M16 82 L103 75 L113 134 L124 137 L131 141 L139 155 L138 161 L136 169 L120 181 L128 204 '
                + 'L106 212 L76 173 L19 160 Z', 'chest'),
            fist: joint(216, 99, 'M179 100 L193 54 L244 51 L276 123 L268 201 L242 198 L232 193 L229 175 '
                + 'L225 155 L229 140 L209 125 L205 118 Z', 'chest'),
            head: joint(159, 97, 'M111 42 L187 32 L193 83 L175 98 L143 116 L119 106 Z', 'chest')
        },
        move({ body, chest, head, axe, fist }, breath, sway, snarl, strike) {
            // Rock the hips around the front knee. Counter-rotate slightly to hold the rear knee at its cuff.
            const shift = this.stance.sway * sway + this.direction * this.stance.step * strike;
            // Follow the front shin's arc for this small shift (3 units back, 29 up from the ankle).
            const rise = this.parts.leadBoot.y - this.parts.body.y;
            const offset = this.parts.body.x - this.parts.leadBoot.x;
            body.y = this.parts.body.y + (offset + shift / 2) * shift / rise;
            body.angle = -0.3 * shift;
            // Breath and the axe wind-up move above the belt.
            chest.y = this.parts.chest.y - this.parts.body.y - 1.2 * breath + snarl;
            chest.angle = 1.6 * sway - 4 * strike - body.angle;
            head.angle = -3 * breath - 7 * snarl + 4 * strike;
            axe.angle = 4 * breath + 11 * snarl + 26 * strike;
            fist.angle = -2 * sway - 3 * breath - 7 * snarl;
        }
    },
    tex_rat: {
        direction: -1, speed: 3.95,
        base: 'M101 229 L133 227 L135 225 L152 225 L159 226 L182 227 L221 225 L235 274 L77 273 L82 231 Z',
        backing: '#89715c',
        coveredBy: { leadLeg: ['body', 'paw'], body: ['paw', 'farPaw', 'head'] },
        // Continue the dark flank and pale belly behind the near claws when they swing forward.
        underpaint: {
            leadLeg: [
                ['#59453b', 'M117 165 L141 167 L155 206 L154 224 L119 213 Z']
            ],
            body: [
                ['#59453b', 'M122 171 L131 171 L134 190 L145 206 L130 205 L121 202 Z'],
                ['#191419', 'M127 173 L130 170 L134 189 L133 187 L140 202 L136 198 L131 186 Z'],
                ['#827563', 'M127 169 L154 153 L171 159 L151 200 L140 198 L143 206 L138 197 Z'],
                ['#b2a28b', 'M132 167 L146 161 L139 176 L140 180 L136 175 L135 182 Z'],
                ['#a4947e', 'M143 177 L145 187 L148 184 L147 194 Z']
            ]
        },
        parts: {
            // Pivot the fur at the planted ankle. Leave the instep and toes entirely on the base.
            leadLeg: body(143, 226, 'M103 184 L124 165 L134 174 L154 212 L153 228 L147 225 L148 230 '
                + 'L144 226 L144 230 L137 226 L137 230 L134 225 L119 225 L104 210 Z'),
            body: body(167, 224, 'M87 124 L107 66 L117 42 L213 46 L239 177 L220 235 L167 230 '
                + 'L154 220 L153 215 L151 217 L142 211 L145 214 L137 207 L138 211 L127 191 '
                + 'L125 177 L124 168 L117 160 L117 157 L103 153 L98 151 L94 140 L89 135 Z'),
            tail: joint(221, 202, 'M222 193 L241 179 L208 48 L288 44 L292 226 L220 210 Z'),
            // Follow the ear and cheek tufts. The pale throat stays on the torso during a sniff.
            head: joint(110, 108, 'M18 127 L65 55 L106 60 L108 69 L116 67 L123 67 L128 71 '
                + 'L130 82 L124 83 L127 88 L123 94 L114 98 L124 100 L119 102 L127 108 L120 108 '
                + 'L127 117 L120 115 L125 122 L123 121 L125 125 L118 123 L122 130 L114 128 L117 134 '
                + 'L108 132 L111 135 L99 134 L100 137 L93 137 L90 138 L90 151 L81 158 L48 162 Z'),
            paw: joint(161, 149, 'M147 151 L153 144 L160 140 L165 139 L169 144 L174 154 L169 161 '
                + 'L162 166 L157 168 L157 166 L154 169 L151 174 L149 178 L146 183 L147 191 '
                + 'L149 199 L143 197 L139 192 L139 197 L142 203 L137 203 L132 197 L130 189 '
                + 'L130 201 L125 197 L123 190 L124 182 L126 175 L134 169 L138 162 L140 158 L148 151 Z'),
            farPaw: joint(107, 154, 'M70 164 L97 152 L102 149 L104 146 L108 148 L110 154 L111 151 '
                + 'L115 157 L116 155 L121 161 L118 165 L112 168 L104 178 L105 201 L70 203 Z')
        },
        move({ body, leadLeg, tail, head, paw, farPaw }, breath, sway, sniff, strike, phase) {
            body.angle = 1.5 * breath - 4.5 * strike;
            body.y = 224 - 1.4 * breath;
            leadLeg.angle = 2.1 * breath - 4.9 * strike;
            tail.angle = 3 * sway + 2 * Math.sin(phase * 0.7);
            head.angle = -2 * breath + sniff * (6 + 3 * Math.sin(phase * 4)) - 5 * strike;
            paw.angle = 3.5 * breath + 4 * sniff + 8 * strike;
            farPaw.angle = -4 * breath + 4 * sniff - 3 * strike;
        }
    },
    tex_slime: {
        direction: -1, speed: 2.65,
        base: 'M49 187 L59 187 L59 199 L49 199 Z',
        parts: {
            body: body(152, 252, 'M22 257 L22 211 L61 198 L60 179 L72 117 L72 54 L142 55 '
                + 'L173 60 L195 51 L212 142 L218 172 L248 182 L286 220 L285 259 Z'),
            left: joint(63, 107, 'M46 84 L75 81 L68 115 L44 120 Z'),
            right: joint(233, 157, 'M213 135 L253 135 L254 176 L218 172 Z'),
            top: joint(168, 48, 'M151 33 L192 31 L190 57 L151 58 Z')
        },
        move({ body, left, right, top }, breath, sway, bubble, strike, phase) {
            // The whole volume settles against the floor. Loose bubbles lag behind it.
            const compression = 0.045 * breath + 0.027 * bubble + 0.055 * strike;
            body.scaleY = 1 - compression;
            body.scaleX = 1 / Math.sqrt(body.scaleY);
            body.angle = 0.8 * sway - 1.5 * strike;
            left.y = -145 + 6 * Math.sin(phase + 2);
            right.y = -95 - 7 * breath;
            top.y = -204 - 12 * bubble - 3 * sway;
        }
    },
    tex_dragon: {
        direction: -1, speed: 2.26,
        stance: { sway: 2.5, step: 2.4 },
        base: 'M72 238 L113 241 L113 260 L71 260 Z M107 246 L159 246 L159 269 L106 269 Z '
            + 'M161 244 L208 233 L213 262 L158 262 Z',
        backing: '#384522',
        coveredBy: { body: ['head', 'wing'] },
        parts: {
            farLeg: shin(98, 245, 105, 212, 'M85 210 L116 218 L115 242 L82 245 Z'),
            frontLeg: shin(128, 249, 134, 216, 'M112 210 L151 212 L149 249 L115 249 Z'),
            rearLeg: shin(186, 246, 184, 216, 'M149 220 L170 212 L207 210 L208 242 L147 247 Z'),
            // The distant wing stays behind the neck. Only the near wing opens from the shoulder.
            body: body(142, 213, 'M93 133 L117 118 L143 104 L167 104 L174 128 L158 154 L181 154 L196 162 '
                + 'L203 174 L205 214 L191 231 L160 220 L151 223 L129 219 L88 215 L76 205 L90 151 Z'),
            tail: joint(195, 199, 'M195 163 L218 170 L233 170 L232 138 L273 136 L266 218 L200 217 Z'),
            wing: joint(150, 164, 'M140 160 L151 152 L162 143 L167 131 L167 112 L164 106 L164 92 '
                + 'L215 82 L264 85 L249 139 L232 140 L209 159 L204 163 L184 157 L171 162 L158 176 L140 167 Z'),
            head: joint(115, 121, 'M35 154 L44 61 L90 20 L178 26 L172 64 L160 97 L147 97 '
                + 'L160 100 L151 108 L142 113 L146 121 L143 122 L146 124 L135 126 L121 135 L99 137 Z')
        },
        move({ body, wing, head, tail }, breath, sway, flare, strike, phase) {
            body.angle = 1.6 * sway - 3 * strike;
            body.y = 213 - 1.6 * breath;
            wing.angle = -3.2 * breath - 13 * flare - 8 * strike;
            head.angle = -2.6 * breath + 7 * flare - 6 * strike;
            tail.angle = 5 * Math.sin(phase - 1.2) + 6 * strike;
        }
    },
    tex_crystal_burrower: {
        direction: -1, speed: 1.81,
        stance: { sway: 2.4, step: 2.4 },
        base: 'M80 226 L114 229 L123 227 L148 228 L145 263 L80 263 Z M185 232 L236 230 L244 265 L185 265 Z',
        backing: '#302445',
        coveredBy: {
            body: ['head', 'claw', 'farClaw'],
            farClaw: ['head'],
            nearLeg: ['claw']
        },
        parts: {
            farLeg: shin(130, 234, 117, 207, 'M92 192 L112 193 L139 190 L144 210 L152 227 L136 231 '
                + 'L118 231 L111 226 L95 219 Z'),
            nearLeg: shin(211, 235, 201, 202, 'M181 191 L215 185 L220 200 L224 215 L227 224 L229 233 '
                + 'L193 235 L191 222 L187 220 Z'),
            tail: body(210, 198, 'M210 174 L236 179 L257 179 L292 160 L286 220 L222 220 L217 192 Z'),
            body: body(163, 191, 'M95 147 L120 91 L150 66 L198 44 L226 81 L215 120 L206 129 L201 136 L194 144 '
                + 'L182 147 L171 162 L154 179 L143 188 L142 197 L121 200 L111 198 L102 198 L112 168 '
                + 'L125 173 L105 157 Z M181 196 L209 168 L218 184 L218 201 L211 201 L201 196 '
                + 'L197 209 L190 221 L175 217 L176 211 Z'),
            farClaw: joint(88, 161, 'M32 170 L66 118 L75 127 L84 146 L91 154 L104 150 L106 155 '
                + 'L96 171 L83 179 L85 204 L50 218 L31 205 Z'),
            head: joint(104, 139, 'M71 103 L79 69 L116 37 L132 44 L155 36 L154 66 L148 84 L133 101 '
                + 'L147 100 L132 118 L140 121 L124 134 L135 134 L123 144 L103 152 L93 161 '
                + 'L82 162 L77 145 L77 134 Z'),
            claw: joint(181, 160, 'M136 192 L146 179 L156 174 L167 154 L173 160 L181 146 '
                + 'L229 116 L231 157 L217 181 L191 192 L182 208 L175 218 L151 225 Z')
        },
        move({ body, head, tail, farClaw, claw }, breath, sway, dig, strike) {
            body.y = 191 - 1.8 * breath + 2.3 * dig;
            body.angle = 1.25 * sway - 2.4 * strike;
            head.angle = 1.45 * breath - 2.3 * dig - 1.7 * strike;
            claw.angle = 3.2 * breath + 8 * dig + 12 * strike;
            farClaw.angle = -3.2 * breath - 4 * dig + 9 * strike;
            tail.angle = -4 * sway + 8 * dig;
        }
    },
    tex_dire_wolf: {
        direction: -1, speed: 2.86,
        stance: { sway: 3.1, step: 3.8 },
        // Each leg owns its paw down to the claws. The weight shifts around a pad on the floor.
        base: 'M0 0 L1 0 L1 1 L0 1 Z',
        backing: '#211421',
        coveredBy: {
            front: ['body'], near: ['body'], far: ['body'], hock: ['body'],
            body: ['head', 'tail']
        },
        // Continue the shadow behind the haunch and the fur under the raised brow.
        underpaint: {
            hock: [
                ['#563541', 'M210 155 L242 147 L241 169 L224 185 L214 179 Z'],
                ['#774c55', 'M211 156 L227 154 L231 176 L221 167 L227 187 L215 177 Z'],
                ['#352232', 'M236 148 L242 155 L239 163 L237 158 L231 168 Z']
            ],
            body: [
                ['#472035', 'M72 126 L102 115 L104 138 L91 150 L83 145 L71 149 Z'],
                ['#2d1223', 'M76 147 L90 139 L108 137 L99 147 L102 142 L90 146 Z'],
                ['#452337', 'M31 129 L64 119 L65 138 L36 153 L31 149 Z'],
                ['#241222', 'M31 142 L44 129 L39 138 L54 129 L46 136 L40 140 L31 149 Z']
            ]
        },
        parts: {
            front: shin(41, 256, 83, 191, 'M7 225 L47 217 L60 203 L63 192 L71 185 L78 181 L81 173 L99 180 L103 213 '
                + 'L85 227 L72 242 L66 264 L7 264 Z'),
            near: shin(116, 258, 145, 171, 'M86 265 L86 234 L107 229 L105 217 L116 204 L116 170 '
                + 'L147 148 L163 161 L166 177 L166 194 L168 207 L154 224 L144 259 L141 265 Z'),
            far: shin(171, 254, 183, 170, 'M143 265 L145 236 L163 230 L171 207 L167 183 L161 166 '
                + 'L199 153 L204 175 L205 192 L216 199 L198 238 L189 263 Z'),
            hock: shin(255, 257, 218, 147, 'M202 169 L216 138 L229 136 L246 154 L263 166 L277 174 L281 208 L288 265 '
                + 'L221 265 L228 229 L222 209 L212 197 L204 192 Z'),
            body: body(148, 179, 'M31 143 L34 106 L90 43 L184 44 L198 86 L204 119 L226 122 '
                + 'L243 141 L239 147 L234 147 L231 145 L230 154 L226 165 L225 159 L222 156 '
                + 'L223 162 L223 172 L219 169 L213 165 L210 161 L215 168 L220 172 L220 178 L222 184 '
                + 'L217 179 L215 174 L214 182 L211 191 L207 185 L204 181 '
                + 'L198 177 L188 173 L179 175 L172 181 L164 185 L159 182 L158 178 L155 175 L156 167 '
                + 'L155 160 L153 164 L148 160 L140 166 L136 173 L132 178 L132 171 L130 174 L126 178 '
                + 'L123 185 L122 192 L125 190 L125 196 L133 192 L125 214 L115 222 L103 214 L99 206 '
                + 'L97 201 L94 196 L92 191 L88 196 L83 201 L83 193 L81 190 L76 187 L75 191 L72 193 L67 195 '
                + 'L60 184 L45 163 L31 152 Z'),
            tail: joint(213, 133, 'M209 120 L199 100 L198 68 L197 27 L297 25 L300 175 L245 153 L229 144 L220 129 Z'),
            // Follow the brow, ear and cheek tufts. The crest and glowing scars belong to the torso.
            head: joint(56, 136, 'M6 156 L27 137 L31 146 L35 141 L40 136 L38 142 L43 138 L50 133 L56 126 '
                + 'L61 124 L60 133 L65 127 L70 124 L85 120 L95 117 L100 114 L95 123 L90 133 L85 140 '
                + 'L79 144 L87 146 L94 145 L100 143 L96 148 L90 152 L95 155 L99 162 L92 160 L81 160 '
                + 'L86 165 L87 172 L80 169 L74 170 L71 172 L76 176 L78 182 L71 180 L65 182 L59 186 L56 194 '
                + 'L56 210 L30 214 L6 196 Z')
        },
        move({ body, tail, head }, breath, sway, prowl, strike, phase) {
            // Let the shoulders dip on the lunge while the hips stay over the rear legs.
            body.y = 179 - 1.5 * breath + 1.8 * prowl + 4.1 * strike - 2.2 * sway;
            body.angle = 1.3 * sway - 2 * strike;
            head.angle = 2.5 * breath - 7 * prowl + 5 * strike;
            tail.angle = 5 * Math.sin(phase * 0.6 - 0.5) + 5 * prowl + 6 * strike;
        }
    },
    tex_giant_spider: {
        direction: -1, speed: 3.38,
        stance: { sway: 2.3, step: 1.9 },
        base: 'M96 272 L114 250 L136 252 L125 288 L93 289 Z',
        backing: '#271c32',
        coveredBy: {
            fore: ['body'],
            inner: ['body'],
            body: ['head', 'far', 'rear', 'fang', 'farFang'],
            head: ['fang', 'farFang'],
            abdomen: ['far', 'rear']
        },
        parts: {
            // Keep the tuft on the upper joint and pivot the entire front leg at its pointed tip.
            fore: shin(29, 261, 46, 155, 'M2 205 L20 165 L35 157 L44 149 L52 153 L51 166 L47 178 '
                + 'L46 188 L35 201 L35 215 L27 226 L33 266 L3 266 Z'),
            inner: shin(41, 246, 55, 188, 'M31 220 L36 203 L43 201 L51 189 L59 191 L61 204 '
                + 'L57 210 L53 214 L51 221 L48 251 L33 251 Z'),
            near: shin(121, 258, 153, 183, 'M109 263 L115 218 L115 207 L139 172 L158 160 L170 191 L159 240 L140 264 Z'),
            middle: shin(185, 251, 172, 190, 'M157 187 L175 173 L201 194 L193 254 L177 252 L165 214 L147 204 Z'),
            body: body(156, 179, 'M26 160 L28 141 L61 103 L136 94 L163 100 L213 123 L224 148 '
                + 'L213 164 L167 203 L119 216 L109 207 L85 207 L66 208 L56 209 L52 205 L48 201 L41 198 '
                + 'L47 182 L50 173 L49 159 L45 161 L45 154 L37 160 Z'),
            abdomen: joint(170, 144, 'M132 113 L160 30 L257 20 L298 58 L293 145 L257 157 L240 173 '
                + 'L214 181 L197 191 L175 192 Z'),
            far: joint(197, 158, 'M181 159 L187 148 L197 140 L210 144 L217 151 L219 166 L232 181 L246 225 '
                + 'L234 256 L210 280 L191 280 L207 227 L199 201 L194 179 L190 177 L187 164 L183 168 Z'),
            rear: joint(238, 143, 'M218 143 L224 134 L234 127 L248 129 L258 139 L259 152 L282 170 '
                + 'L300 199 L300 252 L269 276 L263 225 L246 185 L241 167 L231 163 L230 153 L224 147 Z'),
            head: joint(106, 186, 'M60 196 L66 186 L68 173 L79 160 L93 128 L169 119 '
                + 'L146 178 L126 207 L113 215 L98 215 L94 225 L97 231 L89 245 L77 245 '
                + 'L70 232 L70 226 L72 219 L63 215 Z'),
            // Keep the two small central jaws on the face as the ivory fangs spread apart.
            fang: joint(99, 213, 'M92 218 L94 211 L100 208 L109 207 L115 212 L115 224 L112 242 '
                + 'L94 258 L83 257 L95 240 L97 233 L94 225 Z', 'head'),
            farFang: joint(73, 213, 'M53 214 L60 207 L70 207 L77 211 L79 217 L75 225 L71 224 '
                + 'L69 232 L74 256 L56 251 L48 232 Z', 'head')
        },
        move({ body, abdomen, far, rear, head, fang, farFang }, breath, sway, snap, strike, phase) {
            body.y = 179 - 1.5 * breath;
            body.angle = 1.4 * sway - 2 * strike;
            abdomen.angle = 2.2 * breath - 5 * snap;
            // The back pair probes the ground in turn. Keep each pointed tip on its leg.
            const probe = Math.sin(phase - 0.6);
            const farLift = Math.max(0, probe) ** 3;
            const rearLift = Math.max(0, -probe) ** 3;
            far.angle = 2.4 * farLift - 1.6 * sway + 3 * strike;
            far.y = -21 - 5 * farLift;
            rear.angle = -3.2 * rearLift - 1.3 * sway + 2 * strike;
            rear.y = -36 - 3.5 * rearLift;
            head.angle = 2 * breath - 3 * snap;
            const spread = 4 * breath + snap * (8 + 5 * Math.sin(phase * 4)) + 11 * strike;
            fang.angle = -spread;
            farFang.angle = spread;
        }
    },
    tex_rotten_ent: {
        direction: -1, speed: 1.68,
        stance: { sway: 1.95, step: 1.9 },
        base: 'M48 300 L65 259 L116 245 L121 247 L150 254 L175 299 Z M190 300 L210 243 L254 246 L300 300 Z',
        backing: '#36232b',
        coveredBy: { body: ['head', 'arm', 'growth'] },
        parts: {
            frontRoot: shin(125, 249, 146, 161, 'M96 202 L115 163 L125 148 L143 134 L174 152 '
                + 'L136 201 L157 230 L131 265 L104 261 Z'),
            backRoot: shin(230, 249, 192, 163, 'M168 157 L188 147 L244 186 L256 255 L217 257 L200 213 L165 193 Z'),
            body: body(162, 162, 'M121 60 L135 23 L163 19 L200 43 L218 95 L206 124 '
                + 'L208 163 L179 168 L145 190 L132 172 L145 134 L119 111 L115 98 Z'),
            head: joint(124, 84, 'M67 28 L103 0 L119 0 L143 57 L149 86 L136 96 L123 115 L98 106 Z'),
            arm: joint(111, 102, 'M7 169 L81 109 L111 101 L122 96 L142 96 L139 122 L124 149 '
                + 'L119 157 L101 175 L88 262 L5 263 Z'),
            growth: joint(177, 81, 'M135 50 L154 19 L224 46 L245 121 L207 152 L206 109 L169 97 Z')
        },
        move({ body, head, arm, growth }, breath, sway, stoop, strike) {
            body.angle = 2.2 * sway - 4 * strike;
            body.y = 162 - 1.7 * breath;
            head.angle = 3 * breath - 7 * stoop;
            arm.angle = 3.6 * breath - 4 * stoop + 9 * strike;
            growth.angle = 1.7 * breath + 4 * stoop;
        }
    },
    tex_thorn_guardian: {
        direction: -1, speed: 1.82,
        stance: { sway: 2.2, step: 2.1 },
        base: 'M28 296 L41 269 L76 248 L132 243 L158 279 L158 294 Z M155 296 L173 245 L238 242 L266 261 L291 296 Z',
        backing: '#381b30',
        coveredBy: { body: ['head', 'left', 'right'] },
        parts: {
            frontRoot: shin(106, 250, 124, 177, 'M72 244 L88 203 L115 151 L153 159 '
                + 'L148 206 L137 223 L141 264 L64 260 Z'),
            backRoot: shin(208, 250, 180, 176, 'M151 166 L198 143 L214 177 L221 212 '
                + 'L241 231 L251 257 L174 261 L150 210 Z'),
            body: body(151, 164, 'M74 104 L122 65 L184 48 L204 48 L221 54 L234 49 L266 61 L251 113 L205 148 '
                + 'L188 186 L153 213 L122 186 L108 159 L98 137 L76 139 Z'),
            head: joint(162, 73, 'M85 62 L126 9 L193 2 L233 14 L225 59 L210 58 L185 68 '
                + 'L173 81 L152 123 L113 129 L110 89 L86 81 Z'),
            left: joint(100, 140, 'M2 166 L43 117 L76 126 L83 135 L103 124 L114 151 '
                + 'L102 177 L89 193 L82 219 L74 231 L62 246 L42 256 L2 246 Z'),
            right: joint(222, 116, 'M208 109 L232 94 L244 107 L263 96 L287 99 L299 183 L292 228 '
                + 'L236 228 L221 204 L216 171 L211 151 L220 132 Z')
        },
        move({ body, head, left, right }, breath, sway, brace, strike) {
            body.y = 164 - 2.3 * breath + 2.6 * brace;
            body.angle = 1.9 * sway - 3.5 * strike;
            head.angle = 2.5 * breath - 4.5 * brace;
            left.angle = 3.6 * breath + 8 * brace + 14 * strike;
            right.angle = -4.5 * breath - 9 * brace + 8 * strike;
        }
    },
    tex_corrupted_treant: {
        direction: -1, speed: 1.42,
        base: 'M96 191 L116 169 L171 169 L184 192 L189 198 L194 203 L203 219 L214 224 '
            + 'L237 233 L279 252 L300 296 L1 297 '
            + 'L1 270 L43 249 L61 237 L75 226 L86 220 Z',
        backing: '#311b2a',
        coveredBy: { body: ['head', 'left', 'right'] },
        parts: {
            body: body(144, 194, 'M75 132 L111 80 L152 59 L178 74 L186 72 L205 78 '
                + 'L213 94 L216 106 L185 128 L199 146 L193 166 '
                + 'L182 181 L185 195 L190 199 L194 206 L86 217 L94 186 L104 178 L106 163 L94 166 L96 147 '
                + 'L87 157 L82 158 L80 151 Z'),
            head: joint(136, 99, 'M46 35 L112 4 L213 3 L269 43 L248 94 L224 101 L214 106 L209 82 L199 72 '
                + 'L195 73 L192 72 L186 71 L183 76 L178 73 L165 79 L144 90 L125 95 L114 107 L108 94 L63 130 Z'),
            left: joint(99, 150, 'M1 193 L36 183 L38 155 L71 144 L80 155 L86 155 L94 148 L98 141 L107 163 L104 173 '
                + 'L95 187 L79 197 L76 216 L70 227 L60 239 L43 244 L40 251 L11 253 L1 241 Z'),
            right: joint(196, 114, 'M185 102 L213 107 L231 101 L245 99 L261 109 L293 143 L284 218 L254 223 '
                + 'L249 235 L228 234 L225 226 L207 220 L199 215 L198 205 L189 200 L183 188 L184 173 L211 159 L228 162 '
                + 'L213 160 L201 142 L182 131 Z')
        },
        move({ body, head, left, right }, breath, sway, reach, strike, phase) {
            body.y = 194 - 2 * breath;
            body.angle = 1.6 * sway - 2 * strike;
            head.angle = 2 * breath - 3.4 * reach;
            left.angle = 2.1 * breath + 3 * reach + 5 * strike;
            right.angle = -2.5 * Math.sin(phase - 0.7) - 4 * reach + 5 * strike;
        }
    }
};
