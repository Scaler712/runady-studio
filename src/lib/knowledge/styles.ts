/**
 * Visual Styles for Ad Creative Generation
 *
 * Ad creative styles with AI image prompt structures and proven templates.
 */

export interface VisualStyle {
  id: string;
  style_name: string;
  display_name: string;
  when_to_use: string;
  visual_signature: {
    background: string;
    accent_colors: string[];
    elements: string[];
    composition: string;
  };
  prompt_template: string;
  industries: string[];
}

export const VISUAL_STYLES: VisualStyle[] = [
  {
    id: 'dark_mode_tech',
    style_name: 'dark_mode_tech',
    display_name: 'Dark Mode Tech',
    when_to_use: 'SaaS products, AI tools, developer audiences, premium tech offers',
    visual_signature: {
      background: '#0A0A0A',
      accent_colors: ['#00FF00', '#3B82F6', '#22C55E'],
      elements: ['subtle grid pattern', 'neon accents', 'product mockups', 'numbered callouts', 'connector lines'],
      composition: 'Central mockup with numbered callout boxes + connector lines pointing to UI elements'
    },
    prompt_template: `Dark background (#0A0A0A) with subtle grid pattern. Central product mockup: [PRODUCT] dashboard on laptop/browser. Three numbered callout boxes with [ACCENT COLOR] connector lines pointing to different parts of the UI. Box 1: "1. [FEATURE]" + "[BENEFIT DESCRIPTION]" pointing to [UI ELEMENT]. Box 2: "2. [FEATURE]" + "[BENEFIT]" pointing to [UI ELEMENT]. Box 3: "3. [FEATURE]" + "[BENEFIT]" pointing to [UI ELEMENT]. Header: "[PRODUCT NAME]" with "[KEY WORD]" in accent color. Bracket styling "[BRAND]" above header. Badge: "[DIFFERENTIATOR]" pill. CTA: "[CTA TEXT]" accent button. Tech/developer aesthetic. 1:1 format.`,
    industries: ['saas', 'tech', 'ai', 'developer_tools', 'b2b']
  },
  {
    id: 'whiteboard_flowchart',
    style_name: 'whiteboard_flowchart',
    display_name: 'Whiteboard/Flowchart',
    when_to_use: 'Educational offers, strategy/consulting, info products explaining a process',
    visual_signature: {
      background: '#1A1A1A',
      accent_colors: ['#FF4500', '#FFFFFF'],
      elements: ['hand-drawn sketch style', 'white lines', 'flowchart boxes', 'arrows', 'decision diamonds'],
      composition: 'Vertical or horizontal process visualization with offer box at bottom'
    },
    prompt_template: `Black background with subtle grid pattern. Hand-drawn whiteboard sketch style flowchart in white lines with orange-red accent color for key elements. Flow starts at top with box "[STARTING POINT]" with sketch text "[CURRENT STATE]". Arrow down to central decision diamond "[KEY QUESTION]" with "NO" arrow going left to red X, "YES" arrow going right to green checkmark. Below the diamond a rounded box "[YOUR SYSTEM]". Three branches flowing down: "[STEP 1]" arrow to "[STEP 2]" arrow to "[STEP 3]". At bottom large orange-red rounded rectangle offer box with header "[OFFER HEADLINE]:" in orange text. White bullet points inside: "[DELIVERABLE 1]" "[DELIVERABLE 2]" "[DELIVERABLE 3]" "[TIMELINE/SPEED PROMISE]". Orange CTA button below "[CTA TEXT]". Hand-sketched whiteboard feel, educational strategy visual, dark background white sketch orange accents. Square format.`,
    industries: ['courses', 'consulting', 'coaching', 'info_products', 'b2b']
  },
  {
    id: 'movie_poster_parody',
    style_name: 'movie_poster_parody',
    display_name: 'Movie Poster Parody',
    when_to_use: 'Pattern interrupt, viral potential, entertainment value, saturated markets needing standout',
    visual_signature: {
      background: 'dramatic cinematic',
      accent_colors: ['movie-specific palette'],
      elements: ['iconic movie composition', 'dramatic lighting', 'business metaphors', 'parody elements'],
      composition: 'Exact homage to iconic movie poster with business/product twist'
    },
    prompt_template: `Style: [MOVIE] original movie poster, iconic composition, photorealistic [GENRE]. Visual: [DETAILED SCENE DESCRIPTION with business metaphors]. Colors: [MOVIE-SPECIFIC PALETTE]. Text Placement: - Top massive ([FONT STYLE], [SIZE]): "[MAIN HEADLINE]" - Tagline ([COLOR], [SIZE]): "[TAGLINE]" - Bottom ([COLOR], [SIZE]): "[CTA]". Technical: Photorealistic movie poster, exact composition homage, cinema quality, [ASPECT RATIO].`,
    industries: ['entertainment', 'viral_marketing', 'courses', 'events', 'high_ticket']
  },
  {
    id: 'retro_propaganda',
    style_name: 'retro_propaganda',
    display_name: 'Retro Propaganda',
    when_to_use: 'B2B industrial, manufacturing, "patriotic" local business, empowerment messaging',
    visual_signature: {
      background: 'deep industrial red or cream',
      accent_colors: ['#B22234', '#FFD700', '#1A1A1A', '#FFFDD0'],
      elements: ['1950s industrial illustration', 'bold comic outlines', 'halftone dot texture', 'radiating sunburst lines'],
      composition: 'Strong confident figure with factory/industrial imagery behind, distressed vintage texture'
    },
    prompt_template: `Style: Retro 1950s industrial illustration, factory automation aesthetic, bold comic outlines. Visual: [SCENE DESCRIPTION with vintage industrial elements]. Colors: Bold red background with yellow/orange radiating sunburst lines, cream/beige machinery, electric blue glowing elements, green output zone. Text Placement: - Top banner (white vintage, 70pt): "[TARGET AUDIENCE]" - Center massive (cream 3D, black outline, 140pt): "[PRODUCT NAME]!" - Left input label (yellow box, 75pt): "INPUT: [WHAT THEY PUT IN]" - Right output label (green burst, 80pt): "RESULT: [WHAT THEY GET]" - Bottom banner (black, yellow, 85pt): "[OBJECTION REMOVERS]". Authentic vintage propaganda poster aesthetic, aged paper texture, patriotic empowerment mood. Square format.`,
    industries: ['manufacturing', 'b2b', 'local_services', 'industrial', 'trades']
  },
  {
    id: 'raw_authentic',
    style_name: 'raw_authentic',
    display_name: 'Raw/Authentic',
    when_to_use: 'Income claims, "proof" ads, local service businesses, high-skepticism audiences',
    visual_signature: {
      background: '#000000',
      accent_colors: ['#FFEB3B', '#FF0000', '#FFFFFF'],
      elements: ['harsh flash photography', 'real money/results', 'concrete/asphalt texture', 'handwritten elements'],
      composition: 'Central proof element (cash, screenshot) with bold text stack above, CTA below'
    },
    prompt_template: `Solid black background, slight concrete/asphalt texture visible. CENTER DOMINANT ELEMENT: Photorealistic stack of [CURRENCY] banknotes - mixed denominations - approximately [AMOUNT] visible. The cash is spread/fanned slightly so multiple bills are visible. Shot from above at slight angle. Harsh direct flash lighting creating strong shadows - like someone photographed their earnings on a table at night. Raw, unpolished, REAL money energy. One bill has handwritten red marker text scrawled on it: "[DAY OF WEEK]" (implying [FREQUENCY] earnings). BOLD TEXT STACK (centered above the cash): Line 1 - White bold caps: "[TARGET AUDIENCE]" Line 2 - Yellow highlighted box, black text inside: "[MONEY RANGE]" Line 3 - White bold: "[FREQUENCY]" Line 4 - Smaller white text: "[QUALIFIER]". BOTTOM: Red rounded button with white bold text: "[CTA] →". Tiny white text below: "[OBJECTION REMOVER]". 1:1 square ratio. The cash must look REAL - wrinkled bills, not perfect stack. Harsh flash photography aesthetic.`,
    industries: ['local_services', 'income_proof', 'trades', 'freelance', 'high_ticket']
  },
  {
    id: 'illustrated_cartoon',
    style_name: 'illustrated_cartoon',
    display_name: 'Illustrated/Cartoon',
    when_to_use: 'Playful brands, B2B trying to stand out, complex concepts made simple',
    visual_signature: {
      background: '#FFFFFF',
      accent_colors: ['brand-specific'],
      elements: ['clean illustrations', 'character-based visuals', 'visual metaphors', 'team assembly'],
      composition: 'Characters or metaphors illustrating the concept with clear visual hierarchy'
    },
    prompt_template: `Bright white background. Illustrated scene: [SCENE DESCRIPTION - characters, metaphors, action]. Each character clearly identifiable by outfit/props: [PERSONA 1] ([IDENTIFIER]), [PERSONA 2] ([IDENTIFIER]). [VISUAL METAPHOR - money flying, hamster wheel, climbing mountain, etc.]. Header: "[HEADLINE]." [EMOTION/MOOD] illustration style. [ASPECT RATIO].`,
    industries: ['b2b', 'saas', 'coaching', 'playful_brands', 'complex_products']
  },
  {
    id: 'professional_mockup',
    style_name: 'professional_mockup',
    display_name: 'Professional Mockup',
    when_to_use: 'SaaS products, feature-rich offers, "look at everything included" positioning',
    visual_signature: {
      background: 'gradient or brand color',
      accent_colors: ['#22C55E', '#3B82F6', 'brand colors'],
      elements: ['multiple device screens', 'feature callout bubbles', 'checkmarks', 'professional software aesthetic'],
      composition: 'Layered depth with central laptop, flanking screens, floating feature bubbles'
    },
    prompt_template: `Style: Modern SaaS product showcase, multi-device mockup, professional software aesthetic. Visual: Multiple device screens layered showing [PRODUCT] interface - CENTER: Large laptop showing [MAIN FEATURE] with example data "[EXAMPLE 1]", "[EXAMPLE 2]"; LEFT: Smaller screen showing [FEATURE 2]; RIGHT: Mobile phone showing push notification "[NOTIFICATION EXAMPLE]"; floating feature callout bubbles in [ACCENT COLOR]: "[FEATURE 1]", "[FEATURE 2]", "[FEATURE 3]"; dark [BRAND COLOR] interface theme, professional SaaS mockup style. Text Placement: Feature bubbles (lime green with checkmarks): "✓ [FEATURE 1]" "✓ [FEATURE 2]" "✓ [FEATURE 3]" "✓ [FEATURE 4]". Bottom banner (dark background, white/yellow text): "[PRODUCT CATEGORY] [PRICE] • [OFFER DETAIL]". Technical: Professional product mockup, realistic interface design, feature showcase quality.`,
    industries: ['saas', 'tech', 'productivity', 'b2b', 'software']
  },
  {
    id: 'warning_label',
    style_name: 'warning_label',
    display_name: 'Warning Label',
    when_to_use: 'Pattern interrupt, compliance-style positioning, "official" feel',
    visual_signature: {
      background: '#FFFFFF or #FFEB3B',
      accent_colors: ['#FF0000', '#000000', '#FFEB3B'],
      elements: ['red border', 'WARNING text', 'caution tape', 'official typography'],
      composition: 'Warning label layout with border, header, body text, and caution elements'
    },
    prompt_template: `Create an advertisement designed like a warning label. Red border with "WARNING" at top in bold black text. Black text "[TARGET AUDIENCE]" below warning header. Large text "[PROVOCATIVE BENEFIT STATEMENT]" in center. Yellow caution tape effect with "[SCARCITY ELEMENT]" text running diagonally. Official warning label aesthetic with bold typography. Exclamation marks in triangles. [ASPECT RATIO].`,
    industries: ['health', 'supplements', 'finance', 'compliance', 'attention_grabbing']
  },
  {
    id: 'notification_chaos',
    style_name: 'notification_chaos',
    display_name: 'Notification Chaos',
    when_to_use: 'Lead generation offers, "leads on autopilot" messaging, visual proof of demand',
    visual_signature: {
      background: 'gradient (brand color)',
      accent_colors: ['#FFFFFF', '#22C55E', 'brand colors'],
      elements: ['notification bubbles', 'user icons', 'timestamp indicators', 'scattered chaotic layout'],
      composition: 'Bold headline at top, promise text, bottom half filled with overlapping notification bubbles'
    },
    prompt_template: `[BRAND COLOR] gradient background transitioning from dark to lighter. Bold italic white text at top: "[TARGET AUDIENCE]" in large caps. Below in white: "[PROMISE]" and highlighted yellow text: "[TIMEFRAME/QUALIFIER]!" Below that white text: "[SPECIFIC VOLUME] per month." Bottom half filled with scattered white notification bubbles at various angles, each showing a green user icon and text "[NOTIFICATION TEXT]" with "now" timestamp. Notifications overlap chaotically showing volume and demand. 1:1 ratio.`,
    industries: ['lead_generation', 'local_services', 'b2b', 'agencies', 'saas']
  }
];

/**
 * Get style by ID
 */
export function getStyleById(id: string): VisualStyle | undefined {
  return VISUAL_STYLES.find(style => style.id === id);
}

/**
 * Get styles suitable for specific industries
 */
export function getStylesByIndustry(industry: string): VisualStyle[] {
  return VISUAL_STYLES.filter(style =>
    style.industries.includes(industry.toLowerCase())
  );
}

/**
 * Get recommended styles based on audience and product type
 */
export function getRecommendedStyles(productType: string, audience: string): VisualStyle[] {
  const recommendations: Record<string, string[]> = {
    'tech_developer': ['dark_mode_tech', 'professional_mockup'],
    'tech_business': ['professional_mockup', 'dark_mode_tech', 'illustrated_cartoon'],
    'course_cold': ['whiteboard_flowchart', 'movie_poster_parody', 'raw_authentic'],
    'course_warm': ['professional_mockup', 'raw_authentic', 'warning_label'],
    'local_services': ['raw_authentic', 'notification_chaos', 'retro_propaganda'],
    'b2b_enterprise': ['professional_mockup', 'illustrated_cartoon', 'dark_mode_tech'],
    'coaching': ['whiteboard_flowchart', 'illustrated_cartoon', 'raw_authentic'],
    'health': ['raw_authentic', 'warning_label', 'retro_propaganda'],
  };

  const key = `${productType.toLowerCase()}_${audience.toLowerCase()}`;
  const styleIds = recommendations[key] || ['professional_mockup', 'raw_authentic', 'dark_mode_tech'];

  return styleIds.map(id => getStyleById(id)).filter((s): s is VisualStyle => s !== undefined);
}

/**
 * Style quick selection guide by audience type
 */
export const STYLE_QUICK_GUIDE: Record<string, string[]> = {
  'Tech/SaaS': ['dark_mode_tech', 'professional_mockup'],
  'Info products': ['whiteboard_flowchart', 'dark_mode_tech'],
  'Local services': ['raw_authentic', 'notification_chaos'],
  'B2B/Enterprise': ['professional_mockup', 'retro_propaganda'],
  'Entertainment/Viral': ['movie_poster_parody'],
  'Manufacturing/Industrial': ['retro_propaganda'],
  'Coaches/Consultants': ['illustrated_cartoon', 'whiteboard_flowchart'],
  'High-ticket': ['movie_poster_parody', 'raw_authentic'],
};
