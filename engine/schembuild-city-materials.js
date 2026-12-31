// Shared reproducible material resolver for BurnStudio UI, worker, and MCP.
// Reference colors derived from catalog averages (zero client textures redistributed).
// Runtime BurnStudio installs real atlas texel averages via installAtlas(atlas).
(function (root) {
  'use strict';
  const DIAGNOSTIC_HEX = 'd946ef';
  const DIAGNOSTIC_RGB = [217, 70, 239];
  const REF = {"stone":["7e7e7e"],"granite":["986a59"],"polished_granite":["9c6d5c"],"diorite":["c0c0c1"],"polished_diorite":["c5c4c6"],"andesite":["89898a"],"polished_andesite":["868988"],"grass_block":["79c05a","7f764f","866043"],"dirt":["8a6346"],"coarse_dirt":["7d5a3f"],"podzol":["5c3f18","7b5638","866043"],"cobblestone":["848384"],"oak_planks":["a58551"],"spruce_planks":["745632"],"birch_planks":["c2b17a"],"jungle_planks":["a37654"],"acacia_planks":["a95b33"],"cherry_planks":["e3b4ae"],"dark_oak_planks":["442c15"],"mangrove_planks":["773932"],"bamboo_planks":["c4af52"],"bamboo_mosaic":["c0ac4f"],"oak_sapling":["54742c"],"spruce_sapling":["2f4129"],"birch_sapling":["8aa55e"],"jungle_sapling":["305713"],"acacia_sapling":["787919"],"cherry_sapling":["c18faa"],"dark_oak_sapling":["486223"],"mangrove_propagule":["63b156"],"bedrock":["5f5f5f"],"water":["387ac4"],"lava":["e05c12"],"sand":["dbd0a4"],"suspicious_sand":["d9cc9e"],"red_sand":["bf6722"],"gravel":["858180"],"suspicious_gravel":["827e7c"],"gold_ore":["998b74"],"deepslate_gold_ore":["847256"],"iron_ore":["8c837c"],"deepslate_iron_ore":["756a63"],"coal_ore":["6f6f6e"],"deepslate_coal_ore":["515152"],"nether_gold_ore":["7e4e31"],"oak_log":["9c7e4c","715834","9c7e4c"],"spruce_log":["6f5230","3c2712","6f5230"],"birch_log":["c5b78f","e0dfdb","c5b78f"],"jungle_log":["9b714c","57451a","9b714c"],"acacia_log":["9c5939","696258","9c5939"],"cherry_log":["ca9c96","38222e","ca9c96"],"dark_oak_log":["452e17","3e301b","452e17"],"mangrove_log":["68342b","554429","68342b"],"mangrove_roots":["4c3d27"],"muddy_mangrove_roots":["463b32"],"bamboo_block":["82933b"],"stripped_spruce_log":["725733","745a35","725733"],"stripped_birch_log":["c0ad76","c5b077","c0ad76"],"stripped_jungle_log":["a67c53","ac8555","a67c53"],"stripped_acacia_log":["a75b34","af5d3c","a75b34"],"stripped_cherry_log":["dda7a0","d79195","dda7a0"],"stripped_dark_oak_log":["432d17","493924","432d17"],"stripped_oak_log":["a2834f","b29157","a2834f"],"stripped_mangrove_log":["6d2d2c","783730","6d2d2c"],"stripped_bamboo_block":["c4af52"],"oak_wood":["715834"],"spruce_wood":["3c2712"],"birch_wood":["e0dfdb"],"jungle_wood":["57451a"],"acacia_wood":["696258"],"cherry_wood":["38222e"],"dark_oak_wood":["3e301b"],"mangrove_wood":["554429"],"stripped_oak_wood":["b29157"],"stripped_spruce_wood":["745a35"],"stripped_birch_wood":["c5b077"],"stripped_jungle_wood":["ac8555"],"stripped_acacia_wood":["af5d3c"],"stripped_cherry_wood":["d79195"],"stripped_dark_oak_wood":["493924"],"stripped_mangrove_wood":["783730"],"oak_leaves":["4f842e"],"spruce_leaves":["356342"],"birch_leaves":["74a044"],"jungle_leaves":["428c26"],"acacia_leaves":["708e34"],"cherry_leaves":["ecb2c8"],"dark_oak_leaves":["3a6622"],"mangrove_leaves":["54802a"],"azalea_leaves":["668b3a"],"flowering_azalea_leaves":["7a8c5c"],"sponge":["c5c24b"],"wet_sponge":["adb747"],"glass":["b3d7dc"],"lapis_ore":["747993"],"deepslate_lapis_ore":["575f7f"],"lapis_block":["1f458d"],"dispenser":["848484"],"sandstone":["d9cc9e"],"chiseled_sandstone":["d9cc9e"],"cut_sandstone":["dacfa2"],"note_block":["623f2c"],"white_bed":["eaeded"],"orange_bed":["f17717"],"magenta_bed":["be46b5"],"light_blue_bed":["3cb0da"],"yellow_bed":["f9c62a"],"lime_bed":["71b91a"],"pink_bed":["ee8fad"],"gray_bed":["3f4548"],"light_gray_bed":["8e8f87"],"cyan_bed":["158a91"],"purple_bed":["7b2bad"],"blue_bed":["353a9e"],"brown_bed":["734829"],"green_bed":["556e1c"],"red_bed":["a12823"],"black_bed":["16171b"],"powered_rail":["957e5e"],"detector_rail":["80766b"],"sticky_piston":["7ca258","9e9484","6c6a6a"],"cobweb":["e6eaeb"],"grass":["5f983e"],"fern":["5c923a"],"dead_bush":["705129"],"seagrass":["368112"],"tall_seagrass":["3d8c18"],"piston":["766f67"],"piston_head":["a4885c"],"white_wool":["eaeded"],"orange_wool":["f17717"],"magenta_wool":["be46b5"],"light_blue_wool":["3cb0da"],"yellow_wool":["f9c62a"],"lime_wool":["71b91a"],"pink_wool":["ee8fad"],"gray_wool":["3f4548"],"light_gray_wool":["8e8f87"],"cyan_wool":["158a91"],"purple_wool":["7b2bad"],"blue_wool":["353a9e"],"brown_wool":["734829"],"green_wool":["556e1c"],"red_wool":["a12823"],"black_wool":["16171b"],"moving_piston":["808080"],"dandelion":["b7b435"],"torchflower":["887354"],"poppy":["9e4a27"],"blue_orchid":["34a4c6"],"allium":["aa8fcd"],"azure_bluet":["bed1a2"],"red_tulip":["728926"],"orange_tulip":["7a9024"],"white_tulip":["75a970"],"pink_tulip":["82a081"],"oxeye_daisy":["c8d0b3"],"cornflower":["547cab"],"wither_rose":["2d3119"],"lily_of_the_valley":["93b588"],"brown_mushroom":["a07a61"],"red_mushroom":["dc7262"],"gold_block":["f6d03e"],"iron_block":["dddddd"],"bricks":["996559"],"tnt":["be7b7a"],"bookshelf":["a2824e","765c3e","a2824e"],"chiseled_bookshelf":["b08f58"],"mossy_cobblestone":["727967"],"obsidian":["18122a"],"torch":["fccc60"],"wall_torch":["fccc60"],"fire":["ee8422"],"soul_fire":["4cc6d6"],"spawner":["283444"],"oak_stairs":["a58551"],"chest":["a4722a"],"redstone_wire":["aa1c16"],"diamond_ore":["7e9291"],"deepslate_diamond_ore":["5b7876"],"diamond_block":["71eee5"],"crafting_table":["94683e","7a5230","a2824e"],"wheat":["c6a844"],"farmland":["58351b","866043","866043"],"furnace":["7f7f7f"],"oak_sign":["9e804d"],"spruce_sign":["6c502e"],"birch_sign":["c5b78b"],"acacia_sign":["a05b39"],"cherry_sign":["d5a8a3"],"jungle_sign":["9b704e"],"dark_oak_sign":["422c15"],"mangrove_sign":["723930"],"bamboo_sign":["d1bc59"],"oak_door":["a58551"],"ladder":["84663a"],"rail":["827666"],"cobblestone_stairs":["848384"],"oak_wall_sign":["a58551"],"spruce_wall_sign":["745632"],"birch_wall_sign":["c2b17a"],"acacia_wall_sign":["a95b33"],"cherry_wall_sign":["e3b4ae"],"jungle_wall_sign":["a37654"],"dark_oak_wall_sign":["442c15"],"mangrove_wall_sign":["773932"],"bamboo_wall_sign":["c4af52"],"oak_hanging_sign":["a48654"],"spruce_hanging_sign":["6f573b"],"birch_hanging_sign":["b8a471"],"acacia_hanging_sign":["a2583f"],"cherry_hanging_sign":["c7868a"],"jungle_hanging_sign":["9c7b51"],"dark_oak_hanging_sign":["45392f"],"crimson_hanging_sign":["7f3a58"],"warped_hanging_sign":["388b89"],"mangrove_hanging_sign":["723938"],"bamboo_hanging_sign":["bfac58"],"oak_wall_hanging_sign":["a58551"],"spruce_wall_hanging_sign":["745632"],"birch_wall_hanging_sign":["c2b17a"],"acacia_wall_hanging_sign":["a95b33"],"cherry_wall_hanging_sign":["e3b4ae"],"jungle_wall_hanging_sign":["a37654"],"dark_oak_wall_hanging_sign":["442c15"],"mangrove_wall_hanging_sign":["773932"],"crimson_wall_hanging_sign":["693249"],"warped_wall_hanging_sign":["2d6d68"],"bamboo_wall_hanging_sign":["c4af52"],"lever":["76634b"],"stone_pressure_plate":["7e7e7e"],"iron_door":["dddddd"],"oak_pressure_plate":["a58551"],"spruce_pressure_plate":["745632"],"birch_pressure_plate":["c2b17a"],"jungle_pressure_plate":["a37654"],"acacia_pressure_plate":["a95b33"],"cherry_pressure_plate":["e3b4ae"],"dark_oak_pressure_plate":["442c15"],"mangrove_pressure_plate":["773932"],"bamboo_pressure_plate":["c4af52"],"redstone_ore":["937575"],"deepslate_redstone_ore":["785152"],"redstone_torch":["e0342a"],"redstone_wall_torch":["e0342a"],"stone_button":["7e7e7e"],"snow":["f2f7fa"],"ice":["94bafc"],"snow_block":["f2f7fa"],"cactus":["5e8535"],"clay":["a1a7b4"],"sugar_cane":["94c065"],"jukebox":["623f2c"],"oak_fence":["a58551"],"pumpkin":["c7771d"],"netherrack":["632929"],"soul_sand":["544135"],"soul_soil":["4e3b30"],"basalt":["565659","4c4b4f","565659"],"polished_basalt":["676667","5c5c5e","676667"],"soul_torch":["62e4ee"],"soul_wall_torch":["62e4ee"],"glowstone":["f2c468"],"nether_portal":["943ee8"],"carved_pumpkin":["a7671b"],"jack_o_lantern":["daa349"],"cake":["d2b1a3"],"repeater":["a5a5a4"],"white_stained_glass":["ffffff"],"orange_stained_glass":["d87f33"],"magenta_stained_glass":["b24cd8"],"light_blue_stained_glass":["6699d8"],"yellow_stained_glass":["e5e533"],"lime_stained_glass":["7fcc19"],"pink_stained_glass":["f27fa5"],"gray_stained_glass":["4c4c4c"],"light_gray_stained_glass":["999999"],"cyan_stained_glass":["4c7f99"],"purple_stained_glass":["7f3fb2"],"blue_stained_glass":["334cb2"],"brown_stained_glass":["664c33"],"green_stained_glass":["667f33"],"red_stained_glass":["993333"],"black_stained_glass":["191919"],"oak_trapdoor":["83683c"],"spruce_trapdoor":["695032"],"birch_trapdoor":["d3c8a8"],"jungle_trapdoor":["9d7250"],"acacia_trapdoor":["a05936"],"cherry_trapdoor":["e3b4ae"],"dark_oak_trapdoor":["4e3318"],"mangrove_trapdoor":["70332c"],"bamboo_trapdoor":["c9b557"],"stone_bricks":["7c7b7c"],"mossy_stone_bricks":["767b6e"],"cracked_stone_bricks":["787778"],"chiseled_stone_bricks":["7a797a"],"packed_mud":["8f6b50"],"mud_bricks":["8b6950"],"infested_stone":["7e7e7e"],"infested_cobblestone":["848384"],"infested_stone_bricks":["7c7b7c"],"infested_mossy_stone_bricks":["767b6e"],"infested_cracked_stone_bricks":["787778"],"infested_chiseled_stone_bricks":["7a797a"],"brown_mushroom_block":["957051"],"red_mushroom_block":["c93938"],"mushroom_stem":["cbc5ba","cbc5ba","cbc5ba"],"iron_bars":["8a8e92"],"chain":["3e4452"],"glass_pane":["b3d7dc"],"melon":["7c941e"],"attached_pumpkin_stem":["929292","929292","929292"],"attached_melon_stem":["929392","929392","929392"],"pumpkin_stem":["9f9f9f","9f9f9f","9f9f9f"],"melon_stem":["a0a0a0","a0a0a0","a0a0a0"],"vine":["42762a"],"glow_lichen":["72847a"],"oak_fence_gate":["a58551"],"brick_stairs":["996559"],"stone_brick_stairs":["7c7b7c"],"mud_brick_stairs":["8b6950"],"mycelium":["6f6265","72584c","866043"],"lily_pad":["208030"],"nether_bricks":["2f171b"],"nether_brick_fence":["2f171b"],"nether_brick_stairs":["2f171b"],"nether_wart":["750909"],"enchanting_table":["556864"],"brewing_stand":["8e7b68"],"cauldron":["4c4b4c"],"water_cauldron":["387ac4","48484c","444448"],"lava_cauldron":["e05c12","48484c","444448"],"powder_snow_cauldron":["f2f7fa","48484c","444448"],"end_portal":["0b101a"],"end_portal_frame":["b0b483"],"end_stone":["dce09f"],"dragon_egg":["110a13"],"redstone_lamp":["6b3e22"],"cocoa":["985c2a"],"sandstone_stairs":["d9cc9e"],"emerald_ore":["768e7a"],"deepslate_emerald_ore":["5a7760"],"ender_chest":["263638"],"tripwire_hook":["90867a"],"tripwire":["858585"],"emerald_block":["39ce63"],"spruce_stairs":["745632"],"birch_stairs":["c2b17a"],"jungle_stairs":["a37654"],"command_block":["b68c7b"],"beacon":["92ded9"],"cobblestone_wall":["848384"],"mossy_cobblestone_wall":["727967"],"flower_pot":["7d4536"],"potted_torchflower":["887354"],"potted_oak_sapling":["54742c"],"potted_spruce_sapling":["2f4129"],"potted_birch_sapling":["8aa55e"],"potted_jungle_sapling":["305713"],"potted_acacia_sapling":["787919"],"potted_cherry_sapling":["c18faa"],"potted_dark_oak_sapling":["486223"],"potted_mangrove_propagule":["63b156"],"potted_fern":["808080"],"potted_dandelion":["b7b435"],"potted_poppy":["9e4a27"],"potted_blue_orchid":["34a4c6"],"potted_allium":["aa8fcd"],"potted_azure_bluet":["bed1a2"],"potted_red_tulip":["728926"],"potted_orange_tulip":["7a9024"],"potted_white_tulip":["75a970"],"potted_pink_tulip":["82a081"],"potted_oxeye_daisy":["c8d0b3"],"potted_cornflower":["547cab"],"potted_lily_of_the_valley":["93b588"],"potted_wither_rose":["2d3119"],"potted_red_mushroom":["dc7262"],"potted_brown_mushroom":["a07a61"],"potted_dead_bush":["705129"],"potted_cactus":["5c823c"],"carrots":["689c38"],"potatoes":["609434"],"oak_button":["a58551"],"spruce_button":["745632"],"birch_button":["c2b17a"],"jungle_button":["a37654"],"acacia_button":["a95b33"],"cherry_button":["e3b4ae"],"dark_oak_button":["442c15"],"mangrove_button":["773932"],"bamboo_button":["c4af52"],"skeleton_skull":["c8c6c0"],"skeleton_wall_skull":["c8c6c0"],"wither_skeleton_skull":["2e2e30"],"wither_skeleton_wall_skull":["2e2e30"],"zombie_head":["587a48"],"zombie_wall_head":["587a48"],"player_head":["bc9272"],"player_wall_head":["bc9272"],"creeper_head":["5ca44e"],"creeper_wall_head":["5ca44e"],"dragon_head":["2a2230"],"dragon_wall_head":["2a2230"],"piglin_head":["c28676"],"piglin_wall_head":["c28676"],"anvil":["454545"],"chipped_anvil":["4b4a4a"],"damaged_anvil":["4a4a4a"],"trapped_chest":["a46e2a"],"light_weighted_pressure_plate":["f6d03e"],"heavy_weighted_pressure_plate":["dadada"],"comparator":["acaaa8"],"daylight_detector":["443824"],"redstone_block":["b51a07"],"nether_quartz_ore":["7e5953"],"hopper":["4d4c4c"],"quartz_block":["ebe5de"],"chiseled_quartz_block":["e8e3da"],"quartz_pillar":["ebe6df","e8e2da","ebe6df"],"quartz_stairs":["ebe5de"],"activator_rail":["7a6d62"],"dropper":["848484"],"white_terracotta":["d2b2a1"],"orange_terracotta":["a25426"],"magenta_terracotta":["96586d"],"light_blue_terracotta":["726d8a"],"yellow_terracotta":["ba8523"],"lime_terracotta":["687635"],"pink_terracotta":["a24e4f"],"gray_terracotta":["3a2a24"],"light_gray_terracotta":["876b62"],"cyan_terracotta":["575b5b"],"purple_terracotta":["764656"],"blue_terracotta":["4a3c5b"],"brown_terracotta":["4d3324"],"green_terracotta":["4c532a"],"red_terracotta":["8f3d2f"],"black_terracotta":["251710"],"white_stained_glass_pane":["ffffff"],"orange_stained_glass_pane":["d87f33"],"magenta_stained_glass_pane":["b24cd8"],"light_blue_stained_glass_pane":["6699d8"],"yellow_stained_glass_pane":["e5e533"],"lime_stained_glass_pane":["7fcc19"],"pink_stained_glass_pane":["f27fa5"],"gray_stained_glass_pane":["4c4c4c"],"light_gray_stained_glass_pane":["999999"],"cyan_stained_glass_pane":["4c7f99"],"purple_stained_glass_pane":["7f3fb2"],"blue_stained_glass_pane":["334cb2"],"brown_stained_glass_pane":["664c33"],"green_stained_glass_pane":["667f33"],"red_stained_glass_pane":["993333"],"black_stained_glass_pane":["191919"],"acacia_stairs":["a95b33"],"cherry_stairs":["e3b4ae"],"dark_oak_stairs":["442c15"],"mangrove_stairs":["773932"],"bamboo_stairs":["c4af52"],"bamboo_mosaic_stairs":["c0ac4f"],"slime_block":["70c05d"],"barrier":["dc3c3c"],"light":["fff096"],"iron_trapdoor":["cbcbcb"],"prismarine":["69a09b"],"prismarine_bricks":["66ada1"],"dark_prismarine":["355f4e"],"prismarine_stairs":["69a09b"],"prismarine_brick_stairs":["66ada1"],"dark_prismarine_stairs":["355f4e"],"prismarine_slab":["69a09b"],"prismarine_brick_slab":["66ada1"],"dark_prismarine_slab":["355f4e"],"sea_lantern":["b2e0da"],"hay_block":["a78d0d","a88d27","a78d0d"],"white_carpet":["eaeded"],"orange_carpet":["f17717"],"magenta_carpet":["be46b5"],"light_blue_carpet":["3cb0da"],"yellow_carpet":["f9c62a"],"lime_carpet":["71b91a"],"pink_carpet":["ee8fad"],"gray_carpet":["3f4548"],"light_gray_carpet":["8e8f87"],"cyan_carpet":["158a91"],"purple_carpet":["7b2bad"],"blue_carpet":["353a9e"],"brown_carpet":["734829"],"green_carpet":["556e1c"],"red_carpet":["a12823"],"black_carpet":["16171b"],"terracotta":["985e44"],"coal_block":["131212"],"packed_ice":["8db4fa"],"sunflower":["388321"],"lilac":["a87fa9"],"rose_bush":["9e4c28"],"peony":["a88cb4"],"tall_grass":["5f983e"],"large_fern":["5c923a"],"white_banner":["eaeded"],"orange_banner":["f17717"],"magenta_banner":["be46b5"],"light_blue_banner":["3cb0da"],"yellow_banner":["f9c62a"],"lime_banner":["71b91a"],"pink_banner":["ee8fad"],"gray_banner":["3f4548"],"light_gray_banner":["8e8f87"],"cyan_banner":["158a91"],"purple_banner":["7b2bad"],"blue_banner":["353a9e"],"brown_banner":["734829"],"green_banner":["556e1c"],"red_banner":["a12823"],"black_banner":["16171b"],"white_wall_banner":["eaeded"],"orange_wall_banner":["f17717"],"magenta_wall_banner":["be46b5"],"light_blue_wall_banner":["3cb0da"],"yellow_wall_banner":["f9c62a"],"lime_wall_banner":["71b91a"],"pink_wall_banner":["ee8fad"],"gray_wall_banner":["3f4548"],"light_gray_wall_banner":["8e8f87"],"cyan_wall_banner":["158a91"],"purple_wall_banner":["7b2bad"],"blue_wall_banner":["353a9e"],"brown_wall_banner":["734829"],"green_wall_banner":["556e1c"],"red_wall_banner":["a12823"],"black_wall_banner":["16171b"],"red_sandstone":["bc6420"],"chiseled_red_sandstone":["b8621e"],"cut_red_sandstone":["be6721"],"red_sandstone_stairs":["bc6420"],"oak_slab":["a58551"],"spruce_slab":["745632"],"birch_slab":["c2b17a"],"jungle_slab":["a37654"],"acacia_slab":["a95b33"],"cherry_slab":["e3b4ae"],"dark_oak_slab":["442c15"],"mangrove_slab":["773932"],"bamboo_slab":["c4af52"],"bamboo_mosaic_slab":["c0ac4f"],"stone_slab":["7e7e7e"],"smooth_stone_slab":["a0a0a0"],"sandstone_slab":["d9cc9e"],"cut_sandstone_slab":["dacfa2"],"petrified_oak_slab":["a2824e"],"cobblestone_slab":["848384"],"brick_slab":["996559"],"stone_brick_slab":["7c7b7c"],"mud_brick_slab":["8b6950"],"nether_brick_slab":["2f171b"],"quartz_slab":["ebe5de"],"red_sandstone_slab":["bc6420"],"cut_red_sandstone_slab":["be6721"],"purpur_slab":["ab80ab"],"smooth_stone":["a0a0a0"],"smooth_sandstone":["d9cc9e"],"smooth_quartz":["ece6e0"],"smooth_red_sandstone":["bc6420"],"spruce_fence_gate":["745632"],"birch_fence_gate":["c2b17a"],"jungle_fence_gate":["a37654"],"acacia_fence_gate":["a95b33"],"cherry_fence_gate":["e3b4ae"],"dark_oak_fence_gate":["442c15"],"mangrove_fence_gate":["773932"],"bamboo_fence_gate":["cfba58"],"spruce_fence":["745632"],"birch_fence":["c2b17a"],"jungle_fence":["a37654"],"acacia_fence":["a95b33"],"cherry_fence":["e3b4ae"],"dark_oak_fence":["442c15"],"mangrove_fence":["773932"],"bamboo_fence":["d0bc5b"],"spruce_door":["745632"],"birch_door":["c2b17a"],"jungle_door":["a37654"],"acacia_door":["a95b33"],"cherry_door":["e3b4ae"],"dark_oak_door":["442c15"],"mangrove_door":["773932"],"bamboo_door":["c4af52"],"end_rod":["d8cfc3"],"chorus_plant":["624162"],"chorus_flower":["a894a9"],"purpur_block":["ab80ab"],"purpur_pillar":["ad84ad"],"purpur_stairs":["ab80ab"],"end_stone_bricks":["dbe2a4"],"torchflower_crop":["70943c"],"pitcher_crop":["b48253"],"pitcher_plant":["70a490"],"beetroots":["628c38"],"dirt_path":["947941","88623d","866043"],"end_gateway":["0e1622"],"repeating_command_block":["887ab2"],"chain_command_block":["8ba79a"],"frosted_ice":["94bafc"],"magma_block":["924420"],"nether_wart_block":["750909"],"red_nether_bricks":["4a0b0d"],"bone_block":["e5e2d0"],"structure_void":["ffa0dc"],"observer":["4c4b4b"],"shulker_box":["8c618c"],"white_shulker_box":["d8ddde"],"orange_shulker_box":["eb6b0b"],"magenta_shulker_box":["ae37a4"],"light_blue_shulker_box":["32a5d4"],"yellow_shulker_box":["f8bd1e"],"lime_shulker_box":["65ae17"],"pink_shulker_box":["e77b9e"],"gray_shulker_box":["383b3f"],"light_gray_shulker_box":["7e7e75"],"cyan_shulker_box":["147a88"],"purple_shulker_box":["68219d"],"blue_shulker_box":["2c2e8d"],"brown_shulker_box":["6b4224"],"green_shulker_box":["4f6520"],"red_shulker_box":["8e201f"],"black_shulker_box":["1a1a1e"],"white_glazed_terracotta":["d4dbd7"],"orange_glazed_terracotta":["c09a7f"],"magenta_glazed_terracotta":["d26fc1"],"light_blue_glazed_terracotta":["80b3d4"],"yellow_glazed_terracotta":["edc671"],"lime_glazed_terracotta":["b0c84f"],"pink_glazed_terracotta":["ec9eb7"],"gray_glazed_terracotta":["5b6164"],"light_gray_glazed_terracotta":["9facad"],"cyan_glazed_terracotta":["4f8288"],"purple_glazed_terracotta":["7633a4"],"blue_glazed_terracotta":["324d98"],"brown_glazed_terracotta":["896e60"],"green_glazed_terracotta":["7f9563"],"red_glazed_terracotta":["b8433b"],"black_glazed_terracotta":["592225"],"white_concrete":["cfd5d6"],"orange_concrete":["e06101"],"magenta_concrete":["a9309f"],"light_blue_concrete":["2489c7"],"yellow_concrete":["f1af15"],"lime_concrete":["5ea919"],"pink_concrete":["d6658f"],"gray_concrete":["373a3e"],"light_gray_concrete":["7d7d73"],"cyan_concrete":["157788"],"purple_concrete":["64209c"],"blue_concrete":["2d2f8f"],"brown_concrete":["603c20"],"green_concrete":["495b24"],"red_concrete":["8e2121"],"black_concrete":["080a0f"],"white_concrete_powder":["e2e4e4"],"orange_concrete_powder":["e38423"],"magenta_concrete_powder":["c155b9"],"light_blue_concrete_powder":["4bb5d6"],"yellow_concrete_powder":["e9c739"],"lime_concrete_powder":["7ebd2b"],"pink_concrete_powder":["e59ab6"],"gray_concrete_powder":["4d5155"],"light_gray_concrete_powder":["9b9b95"],"cyan_concrete_powder":["25959d"],"purple_concrete_powder":["8438b2"],"blue_concrete_powder":["474aa7"],"brown_concrete_powder":["7e5536"],"green_concrete_powder":["61782d"],"red_concrete_powder":["a93633"],"black_concrete_powder":["1b1c21"],"kelp":["57902d"],"kelp_plant":["57862c"],"dried_kelp_block":["323a26"],"turtle_egg":["eae4c2"],"sniffer_egg":["a66244"],"dead_tube_coral_block":["857d7a"],"dead_brain_coral_block":["7f7874"],"dead_bubble_coral_block":["857d79"],"dead_fire_coral_block":["857e79"],"dead_horn_coral_block":["88817d"],"tube_coral_block":["335ad1"],"brain_coral_block":["d160a1"],"bubble_coral_block":["a81ea4"],"fire_coral_block":["a7242f"],"horn_coral_block":["d9ca43"],"dead_tube_coral":["78716e"],"dead_brain_coral":["877f7b"],"dead_bubble_coral":["877f7b"],"dead_fire_coral":["8a827e"],"dead_horn_coral":["8f8883"],"tube_coral":["3257ca"],"brain_coral":["c85d9b"],"bubble_coral":["a61ea2"],"fire_coral":["ac282f"],"horn_coral":["d2be40"],"dead_tube_coral_fan":["837d79"],"dead_brain_coral_fan":["87807c"],"dead_bubble_coral_fan":["8f8985"],"dead_fire_coral_fan":["807975"],"dead_horn_coral_fan":["88807b"],"tube_coral_fan":["355fd3"],"brain_coral_fan":["cc589b"],"bubble_coral_fan":["a42aa2"],"fire_coral_fan":["a3252e"],"horn_coral_fan":["cfb93e"],"dead_tube_coral_wall_fan":["857d7a"],"dead_brain_coral_wall_fan":["7f7874"],"dead_bubble_coral_wall_fan":["857d79"],"dead_fire_coral_wall_fan":["857e79"],"dead_horn_coral_wall_fan":["88817d"],"tube_coral_wall_fan":["335ad1"],"brain_coral_wall_fan":["d160a1"],"bubble_coral_wall_fan":["a81ea4"],"fire_coral_wall_fan":["a7242f"],"horn_coral_wall_fan":["d9ca43"],"sea_pickle":["616b3b"],"blue_ice":["74a7fd"],"conduit":["a5927a"],"bamboo_sapling":["6d922a"],"bamboo":["6d922a"],"potted_bamboo":["728042"],"bubble_column":["3e86d4"],"polished_granite_stairs":["9c6d5c"],"smooth_red_sandstone_stairs":["bc6420"],"mossy_stone_brick_stairs":["767b6e"],"polished_diorite_stairs":["c5c4c6"],"mossy_cobblestone_stairs":["727967"],"end_stone_brick_stairs":["dbe2a4"],"stone_stairs":["7e7e7e"],"smooth_sandstone_stairs":["d9cc9e"],"smooth_quartz_stairs":["ece6e0"],"granite_stairs":["986a59"],"andesite_stairs":["89898a"],"red_nether_brick_stairs":["4a0b0d"],"polished_andesite_stairs":["868988"],"diorite_stairs":["c0c0c1"],"polished_granite_slab":["9c6d5c"],"smooth_red_sandstone_slab":["bc6420"],"mossy_stone_brick_slab":["767b6e"],"polished_diorite_slab":["c5c4c6"],"mossy_cobblestone_slab":["727967"],"end_stone_brick_slab":["dbe2a4"],"smooth_sandstone_slab":["d9cc9e"],"smooth_quartz_slab":["ece6e0"],"granite_slab":["986a59"],"andesite_slab":["89898a"],"red_nether_brick_slab":["4a0b0d"],"polished_andesite_slab":["868988"],"diorite_slab":["c0c0c1"],"brick_wall":["996559"],"prismarine_wall":["69a09b"],"red_sandstone_wall":["bc6420"],"mossy_stone_brick_wall":["767b6e"],"granite_wall":["986a59"],"stone_brick_wall":["7c7b7c"],"mud_brick_wall":["8b6950"],"nether_brick_wall":["2f171b"],"andesite_wall":["89898a"],"red_nether_brick_wall":["4a0b0d"],"sandstone_wall":["d9cc9e"],"end_stone_brick_wall":["dbe2a4"],"diorite_wall":["c0c0c1"],"scaffolding":["c3ad50"],"loom":["966d4c"],"barrel":["8a663e","846038","7e5c36"],"smoker":["6b6156"],"blast_furnace":["727272"],"cartography_table":["81756e"],"fletching_table":["c5b393"],"grindstone":["8e8e8e"],"lectern":["af8b55"],"smithing_table":["3e272a"],"stonecutter":["6d625c"],"bell":["fde66e"],"lantern":["f8c462"],"soul_lantern":["62e0e8"],"campfire":["e08234"],"soul_campfire":["58c2d4"],"sweet_berry_bush":["446c30"],"warped_stem":["377573","3f4451","377573"],"stripped_warped_stem":["35837f","3a9794","35837f"],"warped_hyphae":["3a3a4d"],"stripped_warped_hyphae":["398382"],"warped_nylium":["347568"],"warped_fungus":["777965"],"warped_wart_block":["177a7a"],"warped_roots":["148e7e"],"nether_sprouts":["149985"],"crimson_stem":["74344b","611d26","74344b"],"stripped_crimson_stem":["7b3953","8a3a5a","7b3953"],"crimson_hyphae":["5c191d"],"stripped_crimson_hyphae":["89395a"],"crimson_nylium":["852727"],"crimson_fungus":["9d3f2b"],"shroomlight":["f09248"],"weeping_vines":["6a0200"],"weeping_vines_plant":["8d211a"],"twisting_vines":["14937e"],"twisting_vines_plant":["148c7c"],"crimson_roots":["83092b"],"crimson_planks":["693249"],"warped_planks":["2d6d68"],"crimson_slab":["693249"],"warped_slab":["2d6d68"],"crimson_pressure_plate":["693249"],"warped_pressure_plate":["2d6d68"],"crimson_fence":["693249"],"warped_fence":["2d6d68"],"crimson_trapdoor":["6c344a"],"warped_trapdoor":["307b74"],"crimson_fence_gate":["693249"],"warped_fence_gate":["2d6d68"],"crimson_stairs":["693249"],"warped_stairs":["2d6d68"],"crimson_button":["693249"],"warped_button":["2d6d68"],"crimson_door":["693249"],"warped_door":["2d6d68"],"crimson_sign":["693046"],"warped_sign":["2e6a67"],"crimson_wall_sign":["693249"],"warped_wall_sign":["2d6d68"],"structure_block":["796679"],"jigsaw":["5f515f"],"composter":["774c27"],"target":["e7c7be"],"bee_nest":["ca9f52"],"beehive":["a0814f"],"honey_block":["fbbe47"],"honeycomb_block":["e69b35"],"netherite_block":["444042"],"ancient_debris":["634740"],"crying_obsidian":["241340"],"respawn_anchor":["5322a2"],"potted_crimson_fungus":["9d3f2b"],"potted_warped_fungus":["777965"],"potted_crimson_roots":["83092b"],"potted_warped_roots":["148e7e"],"lodestone":["7d7e80"],"blackstone":["2d282e"],"blackstone_stairs":["2d282e"],"blackstone_wall":["2d282e"],"blackstone_slab":["2d282e"],"polished_blackstone":["37333d"],"polished_blackstone_bricks":["332e37"],"cracked_polished_blackstone_bricks":["2f2b32"],"chiseled_polished_blackstone":["39353e"],"polished_blackstone_brick_slab":["332e37"],"polished_blackstone_brick_stairs":["332e37"],"polished_blackstone_brick_wall":["332e37"],"gilded_blackstone":["48382d"],"polished_blackstone_stairs":["37333d"],"polished_blackstone_slab":["37333d"],"polished_blackstone_pressure_plate":["37333d"],"polished_blackstone_button":["37333d"],"polished_blackstone_wall":["37333d"],"chiseled_nether_bricks":["31181d"],"cracked_nether_bricks":["2b1519"],"quartz_bricks":["ebe5de"],"candle":["edce9d"],"white_candle":["d7dede"],"orange_candle":["e06813"],"magenta_candle":["a42f9c"],"light_blue_candle":["238dc8"],"yellow_candle":["d7a934"],"lime_candle":["65b019"],"pink_candle":["d56a91"],"gray_candle":["526062"],"light_gray_candle":["7a7c73"],"cyan_candle":["12807f"],"purple_candle":["6c23a2"],"blue_candle":["3a4ea4"],"brown_candle":["73482a"],"green_candle":["4b6416"],"red_candle":["9d2825"],"black_candle":["29283e"],"candle_cake":["eee0d4","b25c3e","c29866"],"white_candle_cake":["eee0d4","b25c3e","c29866"],"orange_candle_cake":["eee0d4","b25c3e","c29866"],"magenta_candle_cake":["eee0d4","b25c3e","c29866"],"light_blue_candle_cake":["eee0d4","b25c3e","c29866"],"yellow_candle_cake":["eee0d4","b25c3e","c29866"],"lime_candle_cake":["eee0d4","b25c3e","c29866"],"pink_candle_cake":["eee0d4","b25c3e","c29866"],"gray_candle_cake":["eee0d4","b25c3e","c29866"],"light_gray_candle_cake":["eee0d4","b25c3e","c29866"],"cyan_candle_cake":["eee0d4","b25c3e","c29866"],"purple_candle_cake":["eee0d4","b25c3e","c29866"],"blue_candle_cake":["eee0d4","b25c3e","c29866"],"brown_candle_cake":["eee0d4","b25c3e","c29866"],"green_candle_cake":["eee0d4","b25c3e","c29866"],"red_candle_cake":["eee0d4","b25c3e","c29866"],"black_candle_cake":["eee0d4","b25c3e","c29866"],"amethyst_block":["8c67c2"],"budding_amethyst":["8e69bf"],"amethyst_cluster":["ad88d2"],"large_amethyst_bud":["ac8bce"],"medium_amethyst_bud":["a982cd"],"small_amethyst_bud":["8867c3"],"tuff":["6f6f69"],"calcite":["e0e1de"],"tinted_glass":["2d282f"],"powder_snow":["f4f8fc"],"sculk_sensor":["0c323a"],"calibrated_sculk_sensor":["475670"],"sculk":["0e282e"],"sculk_vein":["0b3a43"],"sculk_catalyst":["6b786c"],"sculk_shrieker":["717d6e"],"oxidized_copper":["54a587"],"weathered_copper":["6d9b71"],"exposed_copper":["a37e69"],"copper_block":["c26d52"],"copper_ore":["817f7a"],"deepslate_copper_ore":["65625d"],"oxidized_cut_copper":["529d81"],"weathered_cut_copper":["6f936e"],"exposed_cut_copper":["9e7b67"],"cut_copper":["c16d53"],"oxidized_cut_copper_stairs":["529d81"],"weathered_cut_copper_stairs":["6f936e"],"exposed_cut_copper_stairs":["9e7b67"],"cut_copper_stairs":["c16d53"],"oxidized_cut_copper_slab":["529d81"],"weathered_cut_copper_slab":["6f936e"],"exposed_cut_copper_slab":["9e7b67"],"cut_copper_slab":["c16d53"],"waxed_copper_block":["c26d52"],"waxed_weathered_copper":["6d9b71"],"waxed_exposed_copper":["a37e69"],"waxed_oxidized_copper":["54a587"],"waxed_oxidized_cut_copper":["529d81"],"waxed_weathered_cut_copper":["6f936e"],"waxed_exposed_cut_copper":["9e7b67"],"waxed_cut_copper":["c16d53"],"waxed_oxidized_cut_copper_stairs":["529d81"],"waxed_weathered_cut_copper_stairs":["6f936e"],"waxed_exposed_cut_copper_stairs":["9e7b67"],"waxed_cut_copper_stairs":["c16d53"],"waxed_oxidized_cut_copper_slab":["529d81"],"waxed_weathered_cut_copper_slab":["6f936e"],"waxed_exposed_cut_copper_slab":["9e7b67"],"waxed_cut_copper_slab":["c16d53"],"lightning_rod":["c67155"],"pointed_dripstone":["866b5c"],"dripstone_block":["886e5e"],"cave_vines":["5d722a"],"cave_vines_plant":["5a6a28"],"spore_blossom":["d566a5"],"azalea":["60782e"],"flowering_azalea":["777464"],"moss_carpet":["5b6f2e"],"pink_petals":["f7b9dc"],"moss_block":["5b6f2e"],"big_dripleaf":["4c632c"],"big_dripleaf_stem":["5e752e","5e752e","5e752e"],"small_dripleaf":["6c8031"],"hanging_roots":["a37661"],"rooted_dirt":["946b52"],"mud":["3d3a3d"],"deepslate":["535355"],"cobbled_deepslate":["515153"],"cobbled_deepslate_stairs":["515153"],"cobbled_deepslate_slab":["515153"],"cobbled_deepslate_wall":["515153"],"polished_deepslate":["4c4c4c"],"polished_deepslate_stairs":["4c4c4c"],"polished_deepslate_slab":["4c4c4c"],"polished_deepslate_wall":["4c4c4c"],"deepslate_tiles":["39393a"],"deepslate_tile_stairs":["39393a"],"deepslate_tile_slab":["39393a"],"deepslate_tile_wall":["39393a"],"deepslate_bricks":["4b4b4b"],"deepslate_brick_stairs":["4b4b4b"],"deepslate_brick_slab":["4b4b4b"],"deepslate_brick_wall":["4b4b4b"],"chiseled_deepslate":["39393a"],"cracked_deepslate_bricks":["454546"],"cracked_deepslate_tiles":["373737"],"infested_deepslate":["535355"],"smooth_basalt":["4b4b4f"],"raw_iron_block":["ac8d74"],"raw_copper_block":["a36d53"],"raw_gold_block":["e0b03e"],"potted_azalea_bush":["61792f"],"potted_flowering_azalea_bush":["75745c"],"ochre_froglight":["f6ebbc"],"verdant_froglight":["d7ecd5"],"pearlescent_froglight":["ede4e6"],"frogspawn":["74655e"],"reinforced_deepslate":["767d6e"],"decorated_pot":["a8684e"]};

  let atlasOverrides = null;
  let atlasMissing = new Set();

  const parseHex = (h) => {
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const packRgb = ([r, g, b]) =>
    ((Math.max(0, Math.min(255, Math.round(r))) << 16) |
      (Math.max(0, Math.min(255, Math.round(g))) << 8) |
      Math.max(0, Math.min(255, Math.round(b)))) >>> 0;
  const toHex = ([r, g, b]) =>
    [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

  const groundPlants = new Set(['grass','short_grass','fern','poppy','dandelion','cornflower','oxeye_daisy',
    'azure_bluet','orange_tulip','pink_tulip','white_tulip','allium']);
  const isPlant = id => groundPlants.has(id);
  function renderKind(id) {
    if (isPlant(id)) return 'cutout';
    if (!id || id === 'air' || id === 'cave_air' || id === 'void_air') return 'air';
    if (id === 'water' || id === 'bubble_column' || id === 'lava') return 'fluid';
    if (id === 'nether_portal') return 'translucent';
    if (
      id === 'glass' ||
      id === 'glass_pane' ||
      id.includes('stained_glass') ||
      id === 'ice' ||
      id === 'frosted_ice' ||
      id === 'slime_block' ||
      id === 'honey_block'
    )
      return 'translucent';
    if (
      /_leaves$|_door$|_trapdoor$|_bars$|_fence$|_fence_gate$|_pane$|_sign$|_rail$|^ladder$|^vine$|_sapling$|^grass$|^tall_grass$|^fern$|^large_fern$|^poppy$|^dandelion$|^bamboo|^chain$|_torch$|lantern$|_flower|^azalea|^lily_pad$|^sweet_berry_bush$|^wheat$|^carrots$|^potatoes$|^beetroots$|_coral|^hanging_roots$|^moss_carpet$|^flower_pot$|^potted_/.test(
        id
      )
    )
      return 'cutout';
    return 'opaque';
  }

  function isEmissive(id) {
    return /lantern$|glowstone|shroomlight|sea_lantern|lava$|fire$|torch$|jack_o_lantern|magma_block|end_rod|beacon|redstone_lamp|nether_portal|froglight/.test(
      id
    );
  }

  function isFullCubeShape(id) {
    if (isPlant(id)) return false;
    if (!id || id === 'air' || id === 'cave_air' || id === 'void_air') return false;
    if (
      /_(stairs|slab|wall|fence|fence_gate|door|trapdoor|pane|bed|button|pressure_plate|carpet|sign|hanging_sign|banner|rail|head|skull|candle|candle_cake|cauldron|anvil|chest|pot|sapling|coral_fan|coral_wall_fan|rod|bush|crop|dripleaf|dripstone)$/.test(
        id
      )
    )
      return false;
    if (
      /^(lantern|soul_lantern|torch|soul_torch|redstone_torch|wall_torch|soul_wall_torch|redstone_wall_torch|chain|iron_bars|ladder|vine|snow|grass|tall_grass|fern|large_fern|poppy|dandelion|bamboo|bamboo_sapling|lily_pad|sugar_cane|fire|soul_fire|campfire|soul_campfire|redstone_wire|nether_portal|end_portal|flower_pot|cake|wheat|carrots|potatoes|beetroots|cocoa|lever|tripwire|bell|grindstone|stonecutter|lectern|brewing_stand|hopper|composter|enchanting_table|daylight_detector|end_portal_frame|dragon_egg|turtle_egg|sniffer_egg|scaffolding|pointed_dripstone|water_cauldron|lava_cauldron|powder_snow_cauldron|decorated_pot|end_gateway|barrier|light|structure_void)$|^potted_/.test(
        id
      )
    )
      return false;
    return true;
  }

  function isOpaqueFull(id) {
    return isFullCubeShape(id) && renderKind(id) === 'opaque';
  }

  // face: 'top' | 'bottom' | 'side' | 'end' | axis index (0=X,1=Y,2=Z with sign)
  function faceIndex(face, props, sign = 1) {
    const axis = props?.axis || 'y';
    if (typeof face === 'number') {
      if (axis === 'x') return face === 0 ? 0 : 1;
      if (axis === 'z') return face === 2 ? 0 : 1;
      if (face === 1) return sign >= 0 ? 0 : 2;
      return 1;
    }
    if (face === 'top' || face === 'up') return axis === 'y' ? 0 : 1;
    if (face === 'bottom' || face === 'down') return axis === 'y' ? 2 : 1;
    if (face === 'end') return 0;
    return 1;
  }

  function resolve(id, props = {}, face = 'side', sign = 1, style = null) {
    if (!id || id === 'air' || id === 'cave_air' || id === 'void_air') {
      return {
        id: id || 'air',
        known: true,
        rgb: [0, 0, 0],
        packed: 0,
        hex: '000000',
        alpha: 0,
        kind: 'air',
        emissive: false,
        fullCube: false,
        opaqueFull: false,
        missingModel: false
      };
    }
    const over = atlasOverrides?.get(id);
    const ref = over || REF[id];
    const kind = renderKind(id);
    const emissive = isEmissive(id);
    const fullCube = isFullCubeShape(id);
    const opaqueFull = fullCube && kind === 'opaque';
    if (!ref) {
      return {
        id,
        known: false,
        rgb: DIAGNOSTIC_RGB,
        packed: packRgb(DIAGNOSTIC_RGB),
        hex: DIAGNOSTIC_HEX,
        alpha: 1,
        kind: 'opaque',
        emissive: false,
        fullCube,
        opaqueFull,
        missingModel: true
      };
    }
    const fi = faceIndex(face, props, sign);
    const h = ref.length === 1 ? ref[0] : ref[fi] || ref[1] || ref[0];
    let rgb = parseHex(h);
    if (style === 'autumn' && id === 'grass_block' && fi === 0) rgb = [132, 162, 74];
    else if (style === 'winter' && id === 'grass_block' && fi === 0) rgb = [212, 224, 228];
    return {
      id,
      known: true,
      rgb,
      packed: packRgb(rgb),
      hex: toHex(rgb),
      alpha: kind === 'fluid' ? (id === 'lava' ? 0.96 : 0.72) : kind === 'translucent' ? 0.58 : 1,
      kind,
      emissive,
      fullCube,
      opaqueFull,
      missingModel: atlasMissing.has(id)
    };
  }

  function colorInt(id, face = 'side', props = {}, sign = 1) {
    return resolve(id, props, face, sign).packed;
  }

  function hexOf(id, face = 'side', props = {}, sign = 1) {
    return resolve(id, props, face, sign).hex;
  }

  function has(id) {
    return (
      id === 'air' ||
      id === 'cave_air' ||
      id === 'void_air' ||
      !!atlasOverrides?.has(id) ||
      Object.hasOwn(REF, id)
    );
  }

  function installAtlas(atlas) {
    if (!atlas?.defs || !atlas?.image) {
      atlasOverrides = null;
      atlasMissing = new Set();
      return { count: 0, missing: 0 };
    }
    const w = atlas.image.width,
      h = atlas.image.height;
    const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(atlas.image, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    const next = new Map();
    const missing = new Set();
    const sampleQuad = (quad) => {
      const us = quad.texels.map((t) => t[0]),
        vs = quad.texels.map((t) => t[1]);
      const x0 = Math.max(0, Math.floor(Math.min(...us)));
      const x1 = Math.min(w, Math.ceil(Math.max(...us)));
      const y0 = Math.max(0, Math.floor(Math.min(...vs)));
      const y1 = Math.min(h, Math.ceil(Math.max(...vs)));
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * w + x) * 4;
          if (data[i + 3] < 32) continue;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          n++;
        }
      }
      if (!n) return null;
      return toHex([r / n, g / n, b / n]);
    };
    for (const [id, def] of atlas.defs) {
      if (!def?.quads?.length) {
        missing.add(id);
        continue;
      }
      if (id === 'water' || id === 'lava' || id === 'grass_block' || id.endsWith('_leaves')) {
        if (REF[id]) {
          next.set(id, REF[id]);
          continue;
        }
      }
      const topQ = def.quads.find((q) => q.normal[1] > 0.7);
      const botQ = def.quads.find((q) => q.normal[1] < -0.7);
      const sideQ = def.quads.find((q) => Math.abs(q.normal[2]) > 0.7 || Math.abs(q.normal[0]) > 0.7);
      const t = (topQ && sampleQuad(topQ)) || (sideQ && sampleQuad(sideQ));
      const s = (sideQ && sampleQuad(sideQ)) || t;
      const b = (botQ && sampleQuad(botQ)) || t;
      if (t && s && b) next.set(id, t === s && s === b ? [t] : [t, s, b]);
    }
    const allIds = Object.keys(root.SchemBuildData?.states || {});
    for (const id of allIds) {
      if (id !== 'air' && id !== 'cave_air' && id !== 'void_air' && !atlas.defs.has(id)) missing.add(id);
    }
    atlasOverrides = next;
    atlasMissing = missing;
    return { count: next.size, missing: missing.size };
  }

  function audit(palette, counts = null) {
    const unknownMaterials = [];
    const missingModels = [];
    let totalKnown = 0;
    for (let i = 0; i < palette.length; i++) {
      const raw = palette[i];
      const id = String(raw).replace(/^minecraft:/, '').split('[')[0];
      if (!id || id === 'air' || id === 'cave_air' || id === 'void_air') continue;
      const count = counts ? counts[i] || 0 : 1;
      if (counts && count === 0) continue;
      if (!has(id)) unknownMaterials.push({ id, count });
      else totalKnown += count;
      if (atlasMissing.has(id)) missingModels.push({ id, count });
    }
    return { unknownMaterials, missingModels, totalKnown };
  }

  function swatchesCompat() {
    const out = { air: '000000' };
    for (const [k, v] of Object.entries(REF)) out[k] = v[1] || v[0];
    return out;
  }

  root.SchemCityMaterials = {
    version: '2.0.0',
    DIAGNOSTIC_HEX,
    DIAGNOSTIC_RGB,
    REF,
    resolve,
    colorInt,
    hexOf,
    has,
    isPlant,
    renderKind,
    isEmissive,
    isFullCubeShape,
    isOpaqueFull,
    installAtlas,
    audit,
    swatchesCompat,
    packRgb,
    parseHex
  };
})(typeof window !== 'undefined' ? window : globalThis);
