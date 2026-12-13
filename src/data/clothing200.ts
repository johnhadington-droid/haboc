export interface ClothingCatalogEntry {
  id: string;
  name: string;
  slot: 'top' | 'jacket' | 'bottom' | 'outfit' | 'shoe' | 'hat' | 'eyewear' | 'mask' | 'accessory';
  styleKey: string;
  defaultColor: string;
  trimColor: string;
  vipOnly?: boolean;
  price?: number;
  silhouette: 'hoodie' | 'shirt' | 'tee' | 'blazer' | 'trench' | 'puffer' | 'pants' | 'skirt' | 'dress' | 'suit' | 'sneaker' | 'boot' | 'heel' | 'hat' | 'glasses' | 'mask' | 'bag';
}

export const CLOTHING_200: ClothingCatalogEntry[] = [
  // Tops
  { id: 'top_hoodie', name: 'Sudadera Crepúsculo Premium', slot: 'top', styleKey: 'hoodie', defaultColor: '#2563eb', trimColor: '#f5c451', silhouette: 'hoodie' },
  { id: 'top_tee', name: 'Camiseta Algodón Heavy', slot: 'top', styleKey: 'tee', defaultColor: '#f8fafc', trimColor: '#38bdf8', silhouette: 'tee' },
  { id: 'top_shirt', name: 'Camisa Sastre Cuello Italiano', slot: 'top', styleKey: 'shirt', defaultColor: '#e2e8f0', trimColor: '#1e3a8a', silhouette: 'shirt' },
  { id: 'top_turtleneck', name: 'Cuello Alto Cashmere', slot: 'top', styleKey: 'turtleneck', defaultColor: '#1e293b', trimColor: '#f5c451', silhouette: 'shirt' },
  { id: 'top_polo', name: 'Polo Club Riviera', slot: 'top', styleKey: 'polo', defaultColor: '#0f766e', trimColor: '#f8fafc', silhouette: 'tee' },
  { id: 'top_crop', name: 'Top Deportivo Urbano', slot: 'top', styleKey: 'crop', defaultColor: '#db2777', trimColor: '#f8fafc', silhouette: 'tee' },
  { id: 'top_corset', name: 'Corsé Terciopelo Gala', slot: 'top', styleKey: 'corset', defaultColor: '#881337', trimColor: '#f5c451', vipOnly: true, silhouette: 'shirt' },
  { id: 'top_sweater', name: 'Suéter Trenzado Invierno', slot: 'top', styleKey: 'sweater', defaultColor: '#b45309', trimColor: '#fef3c7', silhouette: 'hoodie' },
  { id: 'top_vest', name: 'Chaleco Sastre Crepúsculo', slot: 'top', styleKey: 'vest', defaultColor: '#334155', trimColor: '#f5c451', silhouette: 'shirt' },
  { id: 'top_kimono', name: 'Blusa Kimono Seda', slot: 'top', styleKey: 'kimono', defaultColor: '#6d28d9', trimColor: '#f5c451', vipOnly: true, silhouette: 'shirt' },
  { id: 'top_bikini', name: 'Top Resort Terciopelo', slot: 'top', styleKey: 'bikini_top', defaultColor: '#be123c', trimColor: '#f5c451', silhouette: 'tee' },
  { id: 'top_resort_bare', name: 'Look Playa / Piscina', slot: 'top', styleKey: 'resort_bare', defaultColor: '#0f172a', trimColor: '#f5c451', silhouette: 'tee' },
  { id: 'top_satin_halter', name: 'Top Halter Satén Noche', slot: 'top', styleKey: 'satin_halter', defaultColor: '#881337', trimColor: '#f5c451', silhouette: 'shirt' },
  { id: 'top_cabana_shirt', name: 'Camisa Resort Lino Abierta', slot: 'top', styleKey: 'cabana_shirt', defaultColor: '#f8fafc', trimColor: '#38bdf8', silhouette: 'shirt' },

  // Jackets
  { id: 'jacket_none', name: 'Sin Chaqueta', slot: 'jacket', styleKey: 'none', defaultColor: '#0f172a', trimColor: '#38bdf8', silhouette: 'blazer' },
  { id: 'jacket_blazer', name: 'Blazer Sastrería Nocturna', slot: 'jacket', styleKey: 'blazer', defaultColor: '#0f2242', trimColor: '#f5c451', silhouette: 'blazer' },
  { id: 'jacket_bomber', name: 'Bomber Aviador Satinada', slot: 'jacket', styleKey: 'bomber', defaultColor: '#1e293b', trimColor: '#f59e0b', silhouette: 'puffer' },
  { id: 'jacket_biker', name: 'Chaqueta Cuero Moto', slot: 'jacket', styleKey: 'biker', defaultColor: '#111827', trimColor: '#cbd5e1', silhouette: 'blazer' },
  { id: 'jacket_trench', name: 'Gabardina Larga Londres', slot: 'jacket', styleKey: 'trench', defaultColor: '#926741', trimColor: '#f5c451', vipOnly: true, silhouette: 'trench' },
  { id: 'jacket_varsity', name: 'Varsity Campus Royal', slot: 'jacket', styleKey: 'varsity', defaultColor: '#1d4ed8', trimColor: '#f8fafc', silhouette: 'puffer' },
  { id: 'jacket_puffer', name: 'Plumas Técnico Alpino', slot: 'jacket', styleKey: 'puffer', defaultColor: '#334155', trimColor: '#38bdf8', silhouette: 'puffer' },
  { id: 'jacket_fur', name: 'Abrigo Gala Imperial VIP', slot: 'jacket', styleKey: 'fur', defaultColor: '#4c1d95', trimColor: '#f5c451', vipOnly: true, silhouette: 'trench' },

  // Bottoms
  { id: 'bottom_slim', name: 'Pantalón Sastre Slim', slot: 'bottom', styleKey: 'slim', defaultColor: '#1e293b', trimColor: '#475569', silhouette: 'pants' },
  { id: 'bottom_cargo', name: 'Cargo Urbano Multipocket', slot: 'bottom', styleKey: 'cargo', defaultColor: '#365314', trimColor: '#1a2e05', silhouette: 'pants' },
  { id: 'bottom_wide', name: 'Pantalón Pinzas Palacio', slot: 'bottom', styleKey: 'wide', defaultColor: '#334155', trimColor: '#f5c451', silhouette: 'pants' },
  { id: 'bottom_jeans', name: 'Denim Selvedge Indigo', slot: 'bottom', styleKey: 'jeans', defaultColor: '#1e3a8a', trimColor: '#93c5fd', silhouette: 'pants' },
  { id: 'bottom_skirt', name: 'Falda Plisada Boutique', slot: 'bottom', styleKey: 'skirt', defaultColor: '#7f1d1d', trimColor: '#f5c451', silhouette: 'skirt' },
  { id: 'bottom_mini', name: 'Minifalda Charol Noche', slot: 'bottom', styleKey: 'mini', defaultColor: '#111827', trimColor: '#38bdf8', vipOnly: true, silhouette: 'skirt' },
  { id: 'bottom_shorts', name: 'Bermuda Resort Lino', slot: 'bottom', styleKey: 'shorts', defaultColor: '#d6cbb8', trimColor: '#785a3a', silhouette: 'pants' },
  { id: 'bottom_swim', name: 'Bañador / Mini Resort', slot: 'bottom', styleKey: 'swim_brief', defaultColor: '#9f1239', trimColor: '#f5c451', silhouette: 'skirt' },
  { id: 'bottom_sarong', name: 'Pareo Seda Resort', slot: 'bottom', styleKey: 'sarong', defaultColor: '#0f766e', trimColor: '#f5c451', silhouette: 'skirt' },

  // Outfits (full sets)
  { id: 'outfit_none', name: 'Conjunto Modular (Libre)', slot: 'outfit', styleKey: 'none', defaultColor: '#1e293b', trimColor: '#38bdf8', silhouette: 'suit' },
  { id: 'outfit_tuxedo', name: 'Esmoquin Grand Hotel VIP', slot: 'outfit', styleKey: 'tuxedo', defaultColor: '#0f172a', trimColor: '#f5c451', vipOnly: true, silhouette: 'suit' },
  { id: 'outfit_gala_dress', name: 'Vestido Gala Terciopelo', slot: 'outfit', styleKey: 'gala_dress', defaultColor: '#881337', trimColor: '#f5c451', vipOnly: true, silhouette: 'dress' },
  { id: 'outfit_cocktail', name: 'Vestido Cóctel Zafiro', slot: 'outfit', styleKey: 'cocktail', defaultColor: '#1d4ed8', trimColor: '#bae6fd', silhouette: 'dress' },
  { id: 'outfit_street_set', name: 'Chándal Técnico Atelier', slot: 'outfit', styleKey: 'street_set', defaultColor: '#1e293b', trimColor: '#38bdf8', silhouette: 'suit' },
  { id: 'outfit_pilot', name: 'Traje Capitán Rooftop', slot: 'outfit', styleKey: 'pilot', defaultColor: '#f8fafc', trimColor: '#f5c451', vipOnly: true, silhouette: 'suit' },
  { id: 'outfit_sunset_lounge', name: 'Conjunto Lounge Atardecer', slot: 'outfit', styleKey: 'sunset_lounge', defaultColor: '#0f766e', trimColor: '#f5c451', silhouette: 'dress' },
  { id: 'outfit_velvet_evening', name: 'Conjunto Noche Terciopelo', slot: 'outfit', styleKey: 'velvet_evening', defaultColor: '#4c1d95', trimColor: '#f5c451', vipOnly: true, silhouette: 'suit' },
  { id: 'outfit_resort_swim', name: 'Conjunto Resort / Poca Ropa', slot: 'outfit', styleKey: 'resort_swim', defaultColor: '#9f1239', trimColor: '#f5c451', silhouette: 'dress' },

  // Shoes
  { id: 'shoe_sneakers', name: 'Sneakers Suela Gruesa', slot: 'shoe', styleKey: 'sneakers', defaultColor: '#f8fafc', trimColor: '#38bdf8', silhouette: 'sneaker' },
  { id: 'shoe_loafers', name: 'Mocasines Piel Italiana', slot: 'shoe', styleKey: 'loafers', defaultColor: '#3b1f14', trimColor: '#f5c451', silhouette: 'sneaker' },
  { id: 'shoe_boots', name: 'Botines Chelsea Negros', slot: 'shoe', styleKey: 'boots', defaultColor: '#111827', trimColor: '#475569', silhouette: 'boot' },
  { id: 'shoe_heels', name: 'Tacones Stiletto Gala', slot: 'shoe', styleKey: 'heels', defaultColor: '#881337', trimColor: '#f5c451', silhouette: 'heel' },
  { id: 'shoe_cyber', name: 'Botas Neón Futura', slot: 'shoe', styleKey: 'cyber', defaultColor: '#0f172a', trimColor: '#38bdf8', vipOnly: true, silhouette: 'boot' },
  { id: 'shoe_barefoot', name: 'Descalzo / Sandalia Suite', slot: 'shoe', styleKey: 'barefoot', defaultColor: '#efb792', trimColor: '#f5c451', silhouette: 'heel' },

  // Hats
  { id: 'hat_none', name: 'Sin Sombrero', slot: 'hat', styleKey: 'none', defaultColor: '#1e293b', trimColor: '#94a3b8', silhouette: 'hat' },
  { id: 'hat_cap', name: 'Gorra Club Bordada', slot: 'hat', styleKey: 'cap', defaultColor: '#1e3a8a', trimColor: '#f5c451', silhouette: 'hat' },
  { id: 'hat_beanie', name: 'Gorro Punto Urbano', slot: 'hat', styleKey: 'beanie', defaultColor: '#b91c1c', trimColor: '#f8fafc', silhouette: 'hat' },
  { id: 'hat_fedora', name: 'Fedora Sastre Clásica', slot: 'hat', styleKey: 'fedora', defaultColor: '#292524', trimColor: '#f5c451', silhouette: 'hat' },
  { id: 'hat_beret', name: 'Boina París Galería', slot: 'hat', styleKey: 'beret', defaultColor: '#881337', trimColor: '#fda4af', silhouette: 'hat' },
  { id: 'hat_crown', name: 'Corona Imperial Oro VIP', slot: 'hat', styleKey: 'crown', defaultColor: '#f5c451', trimColor: '#38bdf8', vipOnly: true, silhouette: 'hat' },
  { id: 'hat_headphones', name: 'Auriculares Estudio Pro', slot: 'hat', styleKey: 'headphones', defaultColor: '#0f172a', trimColor: '#38bdf8', silhouette: 'hat' },
  { id: 'hat_tiara', name: 'Tiara Diamante Real', slot: 'hat', styleKey: 'tiara', defaultColor: '#e2e8f0', trimColor: '#38bdf8', vipOnly: true, silhouette: 'hat' },

  // Eyewear
  { id: 'eye_none', name: 'Sin Gafas', slot: 'eyewear', styleKey: 'none', defaultColor: '#0f172a', trimColor: '#94a3b8', silhouette: 'glasses' },
  { id: 'eye_aviator', name: 'Aviador Dorado Sol', slot: 'eyewear', styleKey: 'aviator', defaultColor: '#f5c451', trimColor: '#0f172a', silhouette: 'glasses' },
  { id: 'eye_round', name: 'Lentes Redondas Intelectual', slot: 'eyewear', styleKey: 'round', defaultColor: '#b45309', trimColor: '#bae6fd', silhouette: 'glasses' },
  { id: 'eye_wayfarer', name: 'Gafas Wayfarer Oscuras', slot: 'eyewear', styleKey: 'wayfarer', defaultColor: '#111827', trimColor: '#38bdf8', silhouette: 'glasses' },
  { id: 'eye_visor', name: 'Visor Ciber Crepúsculo', slot: 'eyewear', styleKey: 'visor', defaultColor: '#38bdf8', trimColor: '#0f172a', vipOnly: true, silhouette: 'glasses' },
  { id: 'eye_monocle', name: 'Monóculo Dorado VIP', slot: 'eyewear', styleKey: 'monocle', defaultColor: '#f5c451', trimColor: '#fef08a', vipOnly: true, silhouette: 'glasses' },

  // Masks
  { id: 'mask_none', name: 'Sin Máscara', slot: 'mask', styleKey: 'none', defaultColor: '#0f172a', trimColor: '#94a3b8', silhouette: 'mask' },
  { id: 'mask_masquerade', name: 'Antifaz Veneciano Oro', slot: 'mask', styleKey: 'masquerade', defaultColor: '#f5c451', trimColor: '#881337', vipOnly: true, silhouette: 'mask' },
  { id: 'mask_noir', name: 'Cubrebocas Técnico Noir', slot: 'mask', styleKey: 'noir', defaultColor: '#111827', trimColor: '#38bdf8', silhouette: 'mask' },

  // Accessories
  { id: 'acc_none', name: 'Sin Accesorio', slot: 'accessory', styleKey: 'none', defaultColor: '#f5c451', trimColor: '#38bdf8', silhouette: 'bag' },
  { id: 'acc_chain', name: 'Cadena Oro Cubana', slot: 'accessory', styleKey: 'chain', defaultColor: '#f5c451', trimColor: '#fef08a', silhouette: 'bag' },
  { id: 'acc_scarf', name: 'Bufanda Seda Invernal', slot: 'accessory', styleKey: 'scarf', defaultColor: '#b91c1c', trimColor: '#f8fafc', silhouette: 'bag' },
  { id: 'acc_backpack', name: 'Mochila Cuero Atelier', slot: 'accessory', styleKey: 'backpack', defaultColor: '#4c2c1b', trimColor: '#f5c451', silhouette: 'bag' },
  { id: 'acc_wings_angel', name: 'Alas Luminosas Ángel VIP', slot: 'accessory', styleKey: 'wings_angel', defaultColor: '#f8fafc', trimColor: '#38bdf8', vipOnly: true, silhouette: 'bag' },
  { id: 'acc_wings_dark', name: 'Alas Crepúsculo Obsidiana', slot: 'accessory', styleKey: 'wings_dark', defaultColor: '#1e1b4b', trimColor: '#a855f7', vipOnly: true, silhouette: 'bag' },
  { id: 'acc_tie', name: 'Corbata Seda Diplomática', slot: 'accessory', styleKey: 'tie', defaultColor: '#991b1b', trimColor: '#f5c451', silhouette: 'bag' },
];
