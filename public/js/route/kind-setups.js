/**
 * kind-setups.js - the closest Fortnite setups for each kind of game, nearest first (2026-12-29). The setup decides the game type behind the
 * design: its cameras, controls, ways to win, colours and what the document says. It used to be picked from a list shared by a whole group of
 * kinds and held to the player count, so a rhythm game for one player became "fight computer enemies" and a hangout for one "stay alive in
 * an open world". Every kind now names its own, and the player count only chooses between them: when none is made for that many players, the
 * nearest still stands.
 *
 * "setup:arrangement" names one of a setup's arrangements (route-data.js variants). Pure: no DOM, no network.
 */
export const KIND_SETUPS = {
  'solo-shooter': ['f_pve', 'e_campaign'], 'coop-shooter': ['f_pve', 's_wave'], 'team-shooter': ['f_team', 'f_obj', 'f_box'], 'hero-shooter': ['f_hero', 'f_obj', 'f_team'],
  'arena-ffa': ['f_ffa', 'f_team'], 'war-shooter': ['f_obj', 'f_team'], 'battle-royale': ['f_br', 'f_zw'], 'extraction-shooter': ['s_extract', 'f_br'], 'looter-shooter': ['e_rpg', 'e_campaign', 'f_pve'],
  'vehicle-combat': ['f_team', 'f_ffa'], 'arcade-shooter': ['f_pve', 's_wave'], heist: ['f_pve', 'e_campaign', 's_stealth'],
  'action-adventure': ['e_rpg', 'e_aa', 'e_quest'], 'open-world-action': ['e_quest', 'e_rpg'], soulslike: ['e_rpg', 'e_dungeon_adv', 'f_pve'], 'character-action': ['e_rpg', 'f_pve'],
  'monster-hunting': ['e_rpg', 'f_pve'], 'action-roguelike': ['e_dungeon_adv:e_rogue', 'f_pve'], 'survivors-like': ['f_pve', 's_wave'], 'beat-em-up': ['f_pve', 'e_campaign'],
  stealth: ['s_stealth', 's_horror'], fighting: ['f_melee', 'f_box'], 'platform-fighter': ['f_melee', 'f_ffa'],
  'open-world-rpg': ['e_quest', 'e_rpg'], 'zelda-like': ['e_aa', 'e_rpg'], 'party-crpg': ['e_story', 'e_rpg'], jrpg: ['e_story', 'e_rpg'], 'monster-collector': ['e_rpg', 'b_pet'],
  'tactics-rpg': ['l_tactic'], 'arpg-loot': ['e_rpg', 'e_dungeon_adv'], mmorpg: ['e_quest'], 'hero-collector': ['l_tactic', 'l_auto'], 'dungeon-crawler': ['e_dungeon_adv:e_crawl', 'e_rpg'],
  'classic-roguelike': ['e_dungeon_adv:e_rogue', 'l_tactic'],
  platformer: ['m_parkour'], 'platformer-3d': ['m_parkour'], metroidvania: ['m_parkour', 'e_aa'], obby: ['m_parkour:m_obby'], 'endless-runner': ['m_run'], 'puzzle-platformer': ['p_plat', 'p_coop'],
  match3: ['p_logic'], 'falling-block': ['p_logic'], 'logic-puzzle': ['p_logic', 'p_coop'], 'word-game': ['p_logic:p_code', 'q_trivia'], 'physics-puzzle': ['p_logic:p_phys', 'p_coop'],
  'puzzle-adventure': ['p_escape', 'p_coop'], 'puzzle-room': ['p_escape', 'p_coop'],
  'story-adventure': ['e_story', 'e_campaign'], 'story-rpg': ['e_story', 'e_rpg'], 'visual-novel': ['e_story', 'o_town:o_char'], detective: ['p_detect'],
  'horror-stealth': ['s_horror', 's_stealth'], 'coop-horror': ['s_horror', 's_zombie'], 'asym-horror': ['s_hunter', 's_tag'], 'horror-escape': ['s_horror'],
  'survival-craft': ['s_open:s_craft'], 'build-sandbox': ['b_deco', 'o_deco'], 'physics-sandbox': ['b_deco:b_physics'], automation: ['b_auto', 'b_tycoon'],
  'life-sim': ['b_farm', 'o_town'], 'household-sim': ['b_farm', 'o_town'], 'job-sim': ['o_town:o_job', 'b_shop'], 'vehicle-sim': ['b_vehicle'], 'space-sim': ['b_vehicle'], 'pet-sim': ['b_pet'],
  'raising-sim': ['b_pet', 'b_farm'], 'cozy-decorate': ['b_deco', 'o_deco'], fishing: ['b_farm', 'o_hangout'],
  management: ['b_tycoon', 'b_shop'], 'ugc-tycoon': ['b_tycoon'], 'grind-simulator': ['b_click', 'b_pet'], 'city-builder': ['b_tycoon'], 'colony-sim': ['b_auto', 'b_tycoon'], 'cooking-rush': ['b_shop', 'q_mini'],
  'idle-clicker': ['b_click:b_idle'], 'sports-manager': ['b_tycoon'],
  rts: ['l_rts'], moba: ['l_moba', 'l_rts'], 'four-x': ['l_tactic', 'l_rts'], 'grand-strategy': ['l_rts'], 'tower-defence': ['l_td', 's_wave'], 'auto-battler': ['l_auto'], 'mobile-4x': ['l_rts:l_war'],
  'card-game': ['l_card'], deckbuilder: ['l_card'], 'board-games': ['l_card', 'l_tactic'], casino: ['l_card'],
  sports: ['m_team:m_team'], 'arcade-sports': ['m_team'], 'target-sports': ['m_team:m_indiv'], 'skate-extreme': ['m_stunt:m_stunt', 'm_circuit:m_stuntrace'], racing: ['m_circuit', 'm_race'],
  'open-world-racing': ['m_circuit'], 'kart-racing': ['m_circuit:m_kart'],
  party: ['q_mini'], 'elimination-show': ['q_mini:q_elim'], 'social-deduction': ['p_deduct', 'q_deduct'], 'party-trivia': ['q_trivia'], 'coop-chaos': ['q_mini:q_mini'], 'prop-hunt': ['q_hide'], 'physics-party': ['q_mini', 'm_stunt'],
  'shared-world': ['o_hangout', 'o_hub', 'o_venue', 'o_avatar'], 'roleplay-town': ['o_town'], rhythm: ['q_music'],
  'hyper-casual': ['m_run', 'm_parkour'], 'io-arena': ['q_mini:q_elim'], merge: ['p_logic'], 'location-ar': ['e_quest:e_scav'], 'maze-arcade': ['m_parkour'], 'paddle-pinball': ['p_logic:p_phys']
};

/** [{ id, arrange }] for a kind, nearest first; empty for a kind nobody listed. */
export const setupsForKind = (kindId) => (KIND_SETUPS[kindId] || []).map((x) => { const [id, arrange] = x.split(':'); return { id, arrange: arrange || null }; });
