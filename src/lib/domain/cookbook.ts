import { type Meal, type RecipeData, type Tag, type Technique, normalizeRecipe } from "./recipe";
import { toUnit } from "./units";

/**
 * PantryChef's own recipes. They work without the AI, and go through exactly the same
 * normalisation, matching, timers and voice control as generated ones.
 */
type StepSpec = [title: string, instruction: string, extra?: { label?: string; temp?: string; safe?: string; cue?: string }];
export interface Spec {
  slug: string;
  title: string;
  about: string;
  cuisine: string;
  /** ISO country the dish comes from, and its name there. */
  country?: string;
  local?: string;
  technique?: Technique[];
  /** Where the dish sits in everyday life, in our own words. */
  culture?: string;
  meals: Meal[];
  tags?: Tag[];
  level: "easy" | "medium" | "hard";
  /** prep, cook, rest minutes */
  time: [number, number, number];
  serves: number;
  /** "quantity unit name | preparation", with a leading "?" when optional and "~" when to taste */
  needs: string[];
  /** ingredient, substitute (null = none works), ratio, effect */
  swaps?: [string, string | null, string | null, string][];
  steps: StepSpec[];
  /** kcal, protein, carbs, fat, fiber, sugar per serving */
  per: [number, number, number, number, number, number];
}

const SPECS: Spec[] = [
  {
    slug: "chicken-adobo", title: "Chicken Adobo", about: "Chicken braised in soy, vinegar and a lot of garlic until the sauce turns glossy.",
    cuisine: "Filipino", meals: ["lunch", "dinner"], tags: ["budget"], level: "easy", time: [10, 45, 0], serves: 4,
    needs: ["800 g Chicken thigh", "6 clove Garlic | crushed", "1 pcs Onion | sliced", "6 tbsp Soy sauce", "4 tbsp Vinegar", "3 pcs Bay leaf", "1 tsp Black pepper", "240 ml Water", "1 tbsp Cooking oil", "?1 tbsp Brown sugar"],
    swaps: [["Vinegar", "Calamansi", "Same amount of juice", "Brighter and fruitier, with less of adobo's sharp tang. Add it near the end so it doesn't turn bitter."], ["Bay leaf", "Oregano", "½ tsp dried", "A different, more herbal aroma. You can also simply leave the bay out."], ["Soy sauce", null, null, "Soy sauce is what makes this adobo. Salt alone gives you adobong puti, which is a different dish."]],
    steps: [
      ["Brown the chicken", "Heat the cooking oil in a wide pan over medium-high heat. Brown the chicken for 6 minutes, turning once.", { label: "Browning", cue: "The skin is golden and lifts off the pan easily." }],
      ["Soften the aromatics", "Push the chicken aside. Add the garlic and onion and stir until fragrant and lightly golden."],
      ["Build the braise", "Pour in the soy sauce, vinegar and water. Add the bay leaves and black pepper. Bring to a boil without stirring, so the vinegar mellows."],
      ["Simmer the chicken", "Cover the pan and simmer over low heat for 25 minutes.", { label: "Chicken", safe: "Chicken is safe at 74°C (165°F) in the thickest part, with juices running clear.", cue: "The meat pulls from the bone with little effort." }],
      ["Reduce the sauce", "Uncover, stir in the brown sugar if you like, and boil gently for 8 minutes until the sauce thickens.", { label: "Sauce", cue: "The sauce coats a spoon." }],
      ["Serve", "Taste, adjust with a splash of vinegar or soy sauce, and serve over hot rice."],
    ], per: [420, 38, 8, 26, 1, 4],
  },
  {
    slug: "sinigang-na-hipon", title: "Sinigang na Hipon", about: "Shrimp and vegetables in a sour tamarind broth that wakes up the whole table.",
    cuisine: "Filipino", meals: ["lunch", "dinner"], tags: ["healthy"], level: "easy", time: [15, 20, 0], serves: 4,
    needs: ["500 g Shrimp | shells on, trimmed", "1 pack Tamarind mix", "2 pcs Tomato | quartered", "1 pcs Onion | quartered", "150 g Radish | sliced", "150 g String beans | cut into 5 cm lengths", "200 g Spinach | or kangkong", "1500 ml Water", "2 tbsp Fish sauce", "?2 pcs Chili"],
    swaps: [["Shrimp", "Fish", "Same weight, in chunks", "A milder broth. Simmer the fish about 6 minutes so it doesn't break up."], ["Tamarind mix", "Calamansi", "About 6 tbsp juice, added off the heat", "Sour and citrusy instead of deep and fruity."]],
    steps: [
      ["Start the broth", "Bring the water, onion and tomato to a boil, then simmer for 5 minutes until the tomato softens.", { label: "Broth" }],
      ["Cook the radish", "Add the radish and simmer for 5 minutes.", { label: "Radish", cue: "A fork goes in with slight resistance." }],
      ["Sour the broth", "Stir in the tamarind mix and fish sauce, then add the string beans and chili. Cook for 3 minutes.", { label: "String beans" }],
      ["Cook the shrimp", "Add the shrimp and cook for 3 minutes.", { label: "Shrimp", safe: "Shrimp must be fully pink and opaque, with no grey, translucent flesh.", cue: "Pink all over and curled into a loose C." }],
      ["Finish", "Turn off the heat, push in the spinach and cover until it wilts. Serve right away."],
    ], per: [190, 28, 14, 2, 4, 6],
  },
  {
    slug: "ginisang-munggo", title: "Ginisang Munggo", about: "Thick mung bean stew with garlic, tomato and greens. Friday food, any day.",
    cuisine: "Filipino", meals: ["lunch", "dinner"], tags: ["budget", "healthy"], level: "easy", time: [10, 50, 0], serves: 4,
    needs: ["250 g Mung beans | rinsed", "5 clove Garlic | minced", "1 pcs Onion | chopped", "2 pcs Tomato | chopped", "150 g Spinach", "1300 ml Water", "2 tbsp Cooking oil", "1 tsp Salt", "~ Black pepper"],
    swaps: [["Spinach", "Moringa leaves", "Same amount", "The traditional choice: earthier, slightly bitter, and quick to cook."]],
    steps: [
      ["Boil the beans", "Bring the mung beans and water to a boil. Lower the heat, partly cover and simmer for 40 minutes, stirring now and then.", { label: "Beans", cue: "The beans have split and mash easily." }],
      ["Sauté the base", "In another pan, heat the oil and cook the garlic until golden. Add the onion and tomato and cook for 5 minutes until soft.", { label: "Aromatics" }],
      ["Combine", "Tip the sautéed mix into the beans with the salt and pepper. Simmer for 5 minutes, adding water if it gets too thick.", { label: "Stew" }],
      ["Add the greens", "Stir in the spinach, turn off the heat and let it wilt before serving."],
    ], per: [310, 17, 44, 8, 13, 6],
  },
  {
    slug: "tortang-talong", title: "Tortang Talong", about: "Smoky charred eggplant flattened into a crisp-edged omelette.",
    cuisine: "Filipino", meals: ["breakfast", "lunch"], tags: ["budget"], level: "easy", time: [10, 20, 0], serves: 2,
    needs: ["2 pcs Eggplant", "3 pcs Egg", "2 tbsp Cooking oil", "0.5 tsp Salt", "~ Black pepper", "?1 pcs Tomato | diced"],
    swaps: [["Eggplant", "Zucchini", "Same number", "Milder and wetter with none of the smokiness. Squeeze it dry before dipping."]],
    steps: [
      ["Char the eggplant", "Hold the eggplants over an open flame or under a hot broiler for 10 minutes, turning until the skin blackens all over.", { label: "Eggplant", cue: "They feel completely soft and start to collapse." }],
      ["Peel and flatten", "Let them cool until you can handle them. Peel off the skin, keep the stem, and flatten the flesh with a fork."],
      ["Season the eggs", "Beat the eggs with the salt and pepper in a wide, shallow dish. Soak each eggplant in the egg."],
      ["Fry", "Heat the oil over medium heat. Slide in each eggplant with extra egg on top and fry for 3 minutes per side.", { label: "First side", safe: "Cook until no liquid egg remains.", cue: "Browned at the edges and set in the middle." }],
      ["Serve", "Top with the tomato and serve with rice."],
    ], per: [265, 12, 14, 19, 7, 9],
  },
  {
    slug: "pancit-bihon", title: "Pancit Bihon", about: "Thin rice noodles tossed with chicken and crisp vegetables in savoury stock.",
    cuisine: "Filipino", meals: ["lunch", "dinner", "snack"], level: "medium", time: [20, 20, 0], serves: 4,
    needs: ["250 g Rice noodles", "250 g Chicken breast | thinly sliced", "2 pcs Carrot | julienned", "200 g Cabbage | shredded", "100 g String beans | sliced", "1 pcs Onion | sliced", "4 clove Garlic | minced", "4 tbsp Soy sauce", "500 ml Chicken stock", "2 tbsp Cooking oil", "3 pcs Calamansi"],
    swaps: [["Calamansi", "Lemon", "1 lemon, in wedges", "Sharper and less floral, but it does the same job."], ["Rice noodles", "Glass noodles", "Same weight", "Chewier and more slippery. Glass noodles soak up less stock, so start with 400 ml."]],
    steps: [
      ["Soak the noodles", "Soak the rice noodles in room-temperature water for 10 minutes, then drain.", { label: "Noodles" }],
      ["Cook the chicken", "Heat the oil in a wok over high heat. Cook the garlic and onion briefly, then add the chicken and stir-fry for 5 minutes.", { label: "Chicken", safe: "No pink should remain in the thickest slice.", cue: "White all the way through." }],
      ["Add the vegetables", "Add the carrot and string beans and toss for 2 minutes, then add the cabbage.", { label: "Vegetables" }],
      ["Simmer the noodles", "Pour in the stock and soy sauce and bring to a boil. Add the noodles and toss for 5 minutes until the liquid is absorbed.", { label: "Noodles in stock", cue: "Tender but still springy." }],
      ["Serve", "Pile onto a platter with the calamansi to squeeze over."],
    ], per: [430, 24, 62, 9, 5, 7],
  },
  {
    slug: "garlic-fried-rice", title: "Sinangag with Fried Egg", about: "Garlic fried rice and a runny-edged egg: the best use of yesterday's rice.",
    cuisine: "Filipino", meals: ["breakfast"], tags: ["budget"], level: "easy", time: [5, 12, 0], serves: 2,
    needs: ["400 g Cooked rice | cold", "6 clove Garlic | minced", "2 pcs Egg", "3 tbsp Cooking oil", "0.5 tsp Salt", "?1 stalk Spring onion | sliced"],
    swaps: [["Cooked rice", null, null, "Freshly cooked rice steams and clumps. If it's all you have, spread it on a tray and chill it first."]],
    steps: [
      ["Fry the garlic", "Put the garlic and oil in a cold pan over medium-low heat and cook for 4 minutes, stirring.", { label: "Garlic", cue: "Pale gold. It keeps darkening off the heat." }],
      ["Fry the rice", "Break up the cold rice, add it with the salt and turn the heat to high. Toss for 5 minutes until hot throughout.", { label: "Rice", safe: "Use rice that was refrigerated within an hour or two of cooking, and reheat it until steaming." }],
      ["Fry the eggs", "In another pan, fry the eggs for 3 minutes, spooning hot oil over the whites.", { label: "Eggs", safe: "Cook the yolk through for children, during pregnancy, or for anyone with a weakened immune system." }],
      ["Serve", "Top the rice with the eggs and spring onion."],
    ], per: [520, 13, 65, 23, 1, 1],
  },
  {
    slug: "kimchi-fried-rice", title: "Kimchi Fried Rice", about: "Sour kimchi, toasted rice and gochujang, with an egg on top.",
    cuisine: "Korean", meals: ["lunch", "dinner"], tags: ["budget"], level: "easy", time: [5, 12, 0], serves: 2,
    needs: ["400 g Cooked rice | cold", "200 g Kimchi | chopped, juice kept", "1 tbsp Gochujang", "1 tbsp Soy sauce", "2 pcs Egg", "2 tbsp Cooking oil", "1 tsp Sesame oil", "?2 stalk Spring onion | sliced"],
    swaps: [["Gochujang", "Hot sauce", "2 tsp plus 1 tsp sugar", "You get the heat and sweetness but lose the fermented depth."], ["Kimchi", null, null, "Kimchi is the dish. Without it you have plain fried rice, which is still a fine lunch."]],
    steps: [
      ["Fry the kimchi", "Heat 1 tablespoon of oil over medium-high heat and fry the kimchi for 4 minutes.", { label: "Kimchi", cue: "Darker, softer and starting to catch at the edges." }],
      ["Add the rice", "Stir in the gochujang, soy sauce and 2 tablespoons of kimchi juice. Add the rice, break it up and fry for 5 minutes.", { label: "Rice", safe: "Leftover rice should be steaming hot all the way through." }],
      ["Fry the eggs", "Fry the eggs in the remaining oil for 3 minutes.", { label: "Eggs" }],
      ["Finish", "Turn off the heat, stir the sesame oil through the rice, and top with the eggs and spring onion."],
    ], per: [505, 14, 67, 20, 4, 4],
  },
  {
    slug: "beef-bulgogi", title: "Beef Bulgogi", about: "Thin beef in a sweet soy marinade, seared fast over high heat.",
    cuisine: "Korean", meals: ["dinner"], level: "easy", time: [15, 10, 30], serves: 4,
    needs: ["600 g Beef sirloin | very thinly sliced", "5 tbsp Soy sauce", "2 tbsp Brown sugar", "1 tbsp Sesame oil", "5 clove Garlic | minced", "1 pcs Apple | grated", "1 pcs Onion | sliced", "1 tbsp Cooking oil", "?1 tbsp Sesame seeds", "0.5 tsp Black pepper"],
    swaps: [["Apple", "Pineapple", "2 tbsp juice", "Pineapple tenderises much faster. Keep the marinade under 30 minutes or the beef goes mushy."], ["Beef sirloin", "Pork", "Same weight, thinly sliced", "Sweeter and richer. Cook it all the way through."]],
    steps: [
      ["Marinate", "Mix the soy sauce, brown sugar, sesame oil, garlic, apple and pepper. Add the beef and onion, cover, and marinate in the fridge for 30 minutes.", { label: "Marinade", safe: "Marinate in the fridge, and never reuse raw marinade as a sauce." }],
      ["Heat the pan", "Heat the oil in a wide pan over high heat until it shimmers."],
      ["Sear in batches", "Lift the beef out of the marinade and sear one layer at a time for 3 minutes per batch.", { label: "Beef", cue: "Browned at the edges with no liquid pooling." }],
      ["Serve", "Scatter with sesame seeds and serve with rice and lettuce."],
    ], per: [360, 34, 15, 18, 1, 11],
  },
  {
    slug: "oyakodon", title: "Oyakodon", about: "Chicken and egg simmered in a sweet soy broth, over a bowl of rice.",
    cuisine: "Japanese", meals: ["lunch", "dinner"], level: "medium", time: [10, 15, 0], serves: 2,
    needs: ["300 g Chicken thigh | bite-size pieces", "4 pcs Egg | lightly beaten", "1 pcs Onion | thinly sliced", "3 tbsp Soy sauce", "2 tbsp Mirin", "1 tbsp Sugar", "150 ml Chicken stock", "400 g Cooked rice | hot", "?1 stalk Spring onion | sliced"],
    swaps: [["Mirin", "Sugar", "2 tsp sugar plus 2 tbsp water", "Same sweetness, slightly less gloss and aroma. It also makes the dish alcohol-free."]],
    steps: [
      ["Simmer the onion", "Bring the stock, soy sauce, mirin and sugar to a simmer in a small pan. Add the onion and cook for 4 minutes.", { label: "Onion" }],
      ["Cook the chicken", "Add the chicken and simmer for 7 minutes, turning once.", { label: "Chicken", safe: "Check the largest piece: no pink, and 74°C (165°F) inside." }],
      ["Add the egg", "Pour the beaten egg over in a circle. Cover and cook on low for 2 minutes.", { label: "Egg", safe: "Cook until fully set if you're serving anyone vulnerable to undercooked egg.", cue: "Just set, with a slight wobble." }],
      ["Serve", "Slide everything over the hot rice and finish with the spring onion."],
    ], per: [640, 44, 74, 17, 2, 14],
  },
  {
    slug: "miso-tofu-soup", title: "Miso Soup with Tofu", about: "Ten quiet minutes to a bowl of something restoring.",
    cuisine: "Japanese", meals: ["breakfast", "snack"], tags: ["healthy", "budget"], level: "easy", time: [5, 8, 0], serves: 2,
    needs: ["600 ml Vegetable stock", "3 tbsp Miso", "200 g Tofu | small cubes", "2 stalk Spring onion | sliced", "80 g Mushroom | sliced", "?1 pcs Nori | torn"],
    swaps: [["Miso", null, null, "Nothing else gives the same savoury, fermented body. Soy sauce makes a pleasant broth, but not miso soup."]],
    steps: [
      ["Simmer the mushrooms", "Bring the stock to a gentle simmer, add the mushrooms and cook for 4 minutes.", { label: "Mushrooms" }],
      ["Warm the tofu", "Add the tofu and heat for 2 minutes.", { label: "Tofu" }],
      ["Dissolve the miso", "Turn off the heat. Loosen the miso with a ladle of hot stock, then stir it back in. Boiling dulls the flavour."],
      ["Serve", "Top with the spring onion and nori."],
    ], per: [150, 13, 12, 6, 3, 5],
  },
  {
    slug: "tomato-egg-stir-fry", title: "Tomato and Egg Stir-Fry", about: "China's favourite home-cooked dinner: soft eggs in a sweet-sour tomato sauce.",
    cuisine: "Chinese", meals: ["lunch", "dinner"], tags: ["budget", "healthy"], level: "easy", time: [5, 10, 0], serves: 2,
    needs: ["4 pcs Egg", "3 pcs Tomato | cut into wedges", "2 tsp Sugar", "0.75 tsp Salt", "2 tbsp Cooking oil", "?2 stalk Spring onion | sliced"],
    swaps: [["Tomato", "Canned tomatoes", "1 can, drained", "Saucier and a little sharper. Add an extra pinch of sugar."]],
    steps: [
      ["Scramble the eggs", "Beat the eggs with a pinch of the salt. Heat half the oil over high heat, scramble the eggs until just set, and lift them out.", { safe: "The eggs finish cooking in the sauce, so don't skip the next steps." }],
      ["Cook the tomato", "Add the rest of the oil and the tomato. Cook for 4 minutes, pressing until the juices run.", { label: "Tomato", cue: "Half collapsed into a sauce." }],
      ["Season", "Stir in the sugar and remaining salt."],
      ["Combine", "Return the eggs and simmer for 1 minute. Top with the spring onion and serve with rice.", { label: "Eggs" }],
    ], per: [320, 15, 14, 24, 2, 11],
  },
  {
    slug: "spaghetti-aglio-olio", title: "Spaghetti Aglio e Olio", about: "Garlic, olive oil, chili and pasta water. Nothing to hide behind.",
    cuisine: "Italian", meals: ["dinner"], tags: ["budget"], level: "easy", time: [5, 15, 0], serves: 2,
    needs: ["200 g Spaghetti", "6 clove Garlic | thinly sliced", "5 tbsp Olive oil", "1 tsp Chili flakes", "2 tsp Salt | for the pasta water", "?10 g Parsley | chopped", "?30 g Parmesan"],
    swaps: [["Olive oil", "Butter", "80 g", "Richer and rounder, closer to a garlic butter pasta. Keep the heat low so it doesn't burn."]],
    steps: [
      ["Boil the pasta", "Boil the spaghetti in salted water for 9 minutes. Keep a cup of the pasta water before draining.", { label: "Spaghetti", cue: "Firm in the very centre." }],
      ["Infuse the oil", "Meanwhile, warm the olive oil and garlic over low heat for 5 minutes, then add the chili flakes.", { label: "Garlic oil", cue: "The garlic is pale gold, never brown." }],
      ["Toss", "Add the spaghetti to the pan with a splash of pasta water. Toss hard for 1 minute until glossy.", { label: "Toss" }],
      ["Serve", "Finish with the parsley and parmesan."],
    ], per: [680, 14, 78, 35, 4, 3],
  },
  {
    slug: "fridge-minestrone", title: "Clear-the-Fridge Minestrone", about: "A forgiving Italian soup that welcomes whatever vegetables are left.",
    cuisine: "Italian", meals: ["lunch", "dinner"], tags: ["healthy", "budget"], level: "easy", time: [15, 35, 0], serves: 4,
    needs: ["1 pcs Onion | diced", "2 pcs Carrot | diced", "3 clove Garlic | minced", "1 pcs Zucchini | diced", "1 can Canned tomatoes", "1 can Kidney beans | drained", "100 g Pasta", "1200 ml Vegetable stock", "2 tbsp Olive oil", "1 tsp Oregano", "~ Salt"],
    swaps: [["Zucchini", "Cabbage", "150 g, shredded", "Sweeter and a bit firmer. Add it with the carrots so it has time to soften."], ["Kidney beans", "Chickpeas", "1 can", "Nuttier, and they hold their shape better."]],
    steps: [
      ["Sweat the vegetables", "Heat the oil over medium heat. Cook the onion, carrot and garlic for 8 minutes until soft.", { label: "Vegetables" }],
      ["Simmer", "Add the zucchini, tomatoes, oregano and stock. Simmer for 15 minutes.", { label: "Soup" }],
      ["Cook the pasta", "Add the beans and pasta and boil for 10 minutes, stirring so nothing sticks.", { label: "Pasta" }],
      ["Season and serve", "Taste for salt and serve hot."],
    ], per: [290, 11, 45, 8, 10, 10],
  },
  {
    slug: "burger-bowl", title: "Burger Bowl", about: "Everything good about a cheeseburger, no bun to hold together.",
    cuisine: "American", meals: ["lunch", "dinner"], level: "easy", time: [10, 10, 0], serves: 2,
    needs: ["350 g Ground beef", "200 g Lettuce | shredded", "1 pcs Tomato | diced", "0.5 pcs Onion | finely diced", "60 g Cheese | grated", "3 tbsp Mayonnaise", "1 tbsp Banana ketchup", "1 tsp Mustard", "0.5 tsp Salt", "0.5 tsp Black pepper"],
    swaps: [["Ground beef", "Ground chicken", "Same weight", "Leaner and milder. Add 1 tbsp oil and cook it all the way through."], ["Mayonnaise", "Yogurt", "Same amount", "Lighter and tangier."]],
    steps: [
      ["Mix the sauce", "Stir together the mayonnaise, ketchup and mustard."],
      ["Brown the beef", "Press the beef into a very hot dry pan. Leave it for 3 minutes, then season, break it up and keep cooking until no pink remains.", { label: "Beef crust", safe: "Ground beef must reach 71°C (160°F). No pink, even in the middle.", cue: "Deep brown and crisp underneath." }],
      ["Melt the cheese", "Scatter the cheese over the beef and turn off the heat."],
      ["Build the bowls", "Divide the lettuce, tomato and onion between bowls. Top with the beef and sauce."],
    ], per: [610, 41, 11, 44, 3, 7],
  },
  {
    slug: "banana-oat-pancakes", title: "Banana Oat Pancakes", about: "Three real ingredients and a blender. Ideal for bananas past their best.",
    cuisine: "American", meals: ["breakfast", "snack"], tags: ["healthy", "budget"], level: "easy", time: [5, 12, 5], serves: 2,
    needs: ["2 pcs Banana | ripe", "100 g Oats", "2 pcs Egg", "1 tsp Baking powder", "0.5 tsp Cinnamon", "1 tbsp Cooking oil", "?1 tbsp Honey"],
    swaps: [["Egg", null, null, "The eggs are what hold these together. For an egg-free pancake, use a recipe designed for it."], ["Oats", "Flour", "80 g", "Fluffier and more like a classic pancake, with less fiber."]],
    steps: [
      ["Blend", "Blend the bananas, oats, eggs, baking powder and cinnamon until smooth."],
      ["Rest the batter", "Let the batter rest for 5 minutes so the oats absorb the liquid.", { label: "Batter" }],
      ["Cook the first side", "Lightly oil a pan over medium-low heat. Pour small pancakes and cook for 3 minutes.", { label: "Pancakes", cue: "Bubbles on top and dry edges." }],
      ["Flip", "Flip and cook for 2 minutes more, until the centre springs back.", { label: "Second side", safe: "No wet batter should remain in the middle." }],
      ["Serve", "Drizzle with honey and serve warm."],
    ], per: [410, 14, 60, 14, 8, 17],
  },
  {
    slug: "chickpea-coconut-curry", title: "Chickpea Coconut Curry", about: "A creamy weeknight curry built entirely from the cupboard.",
    cuisine: "International", meals: ["dinner"], tags: ["budget", "healthy"], level: "easy", time: [10, 25, 0], serves: 4,
    needs: ["2 can Chickpeas | drained", "400 ml Coconut milk", "1 can Canned tomatoes", "1 pcs Onion | diced", "4 clove Garlic | minced", "15 g Ginger | grated", "2 tbsp Curry powder", "2 tbsp Cooking oil", "1 tsp Salt", "?100 g Spinach"],
    swaps: [["Coconut milk", "Heavy cream", "200 ml plus 200 ml water", "Richer and no longer dairy-free, without the coconut sweetness."], ["Chickpeas", "Potato", "4, cubed", "Softer and starchier. Simmer about 10 minutes longer."]],
    steps: [
      ["Cook the onion", "Heat the oil over medium heat and cook the onion for 6 minutes until golden.", { label: "Onion" }],
      ["Bloom the spices", "Add the garlic, ginger and curry powder and stir for 1 minute.", { label: "Spices", cue: "Fragrant, not smoking." }],
      ["Simmer the curry", "Add the tomatoes, coconut milk, chickpeas and salt. Simmer for 15 minutes.", { label: "Curry", cue: "Thick enough to coat a spoon." }],
      ["Finish", "Stir in the spinach until wilted and serve with rice."],
    ], per: [450, 12, 38, 29, 11, 8],
  },
  {
    slug: "mango-yogurt-cups", title: "Mango Yogurt Cups", about: "Cold, creamy and ready before the coffee is.",
    cuisine: "International", meals: ["dessert", "snack", "breakfast"], tags: ["healthy"], level: "easy", time: [10, 0, 0], serves: 2,
    needs: ["1 pcs Mango | cubed", "300 g Yogurt", "1 tbsp Honey", "40 g Oats | toasted"],
    swaps: [["Mango", "Banana", "2, sliced", "Creamier and less tart. Slice just before serving so it doesn't brown."], ["Honey", "Brown sugar", "2 tsp", "Slightly caramelly, and suitable for children under one, who must not have honey."]],
    steps: [
      ["Sweeten the yogurt", "Stir the honey into the yogurt.", { safe: "Honey isn't safe for babies under 12 months." }],
      ["Layer", "Layer the yogurt, mango and oats in two glasses."],
      ["Serve", "Serve straight away while the oats are crisp, or chill until needed."],
    ], per: [280, 12, 48, 6, 4, 34],
  },
  {
    slug: "garlic-butter-salmon", title: "Garlic Butter Salmon", about: "Crisp-skinned salmon basted with garlic butter and lemon.",
    cuisine: "International", meals: ["dinner"], tags: ["healthy"], level: "medium", time: [5, 12, 0], serves: 2,
    needs: ["350 g Salmon | two fillets, patted dry", "30 g Butter", "3 clove Garlic | crushed", "1 pcs Lemon", "1 tbsp Cooking oil", "0.5 tsp Salt", "200 g Broccoli | florets"],
    swaps: [["Butter", "Olive oil", "2 tbsp", "Lighter and dairy-free. You lose the nutty browned flavour."], ["Broccoli", "String beans", "Same weight", "Snappier. Steam for about the same time."]],
    steps: [
      ["Steam the broccoli", "Steam the broccoli for 5 minutes and set aside.", { label: "Broccoli" }],
      ["Sear the salmon", "Heat the oil over medium-high heat. Season the salmon with salt and lay it skin side down. Press lightly and cook for 5 minutes.", { label: "Salmon skin", cue: "The skin is crisp and the flesh has turned opaque two-thirds of the way up." }],
      ["Baste", "Flip, add the butter and garlic, and spoon the butter over the fish for 2 minutes.", { label: "Basting", safe: "Fish is safe at 63°C (145°F), when it flakes easily and is opaque throughout." }],
      ["Serve", "Squeeze the lemon over and serve with the broccoli."],
    ], per: [540, 38, 9, 39, 3, 3],
  },
];

function parseNeed(spec: string) {
  const optional = spec.startsWith("?");
  const toTaste = spec.startsWith("~");
  const [head, preparation] = spec.replace(/^[?~]\s*/, "").split("|").map((s) => s.trim());
  if (toTaste) return { name: head, quantity: null, unit: null, preparation: preparation ?? null, optional };
  const [, quantity, unit, name] = head.match(/^([\d.]+) (\S+) (.+)$/)!;
  return { name, quantity: Number(quantity), unit: toUnit(unit), preparation: preparation ?? null, optional };
}

export interface CookbookRecipe {
  slug: string;
  data: RecipeData;
}

export function buildRecipe(s: Spec): CookbookRecipe {
  const ingredients = s.needs.map(parseNeed);
  const data = normalizeRecipe({
    title: s.title, description: s.about, cuisine: s.cuisine, local_title: s.local ?? null, country_code: s.country ?? null, origin: "adaptation", meal_types: s.meals, tags: s.tags ?? [], difficulty: s.level,
    prep_minutes: s.time[0], cook_minutes: s.time[1], rest_minutes: s.time[2], servings: s.serves,
    ingredients,
    substitutions: (s.swaps ?? []).map(([ingredient, substitute, ratio, effect]) => ({ ingredient, substitute, ratio, effect })),
    steps: s.steps.map(([title, instruction, x = {}]) => ({
      title, instruction, estimated_seconds: 120, timer_required: false, timer_seconds: null, timer_label: x.label ?? null, temperature: x.temp ?? null,
      ingredient_names: ingredients.filter((i) => instruction.toLowerCase().includes(i.name.toLowerCase().split(" ").at(-1)!)).map((i) => i.name),
      safety_note: x.safe ?? null, doneness_cue: x.cue ?? null,
    })),
    nutrition: { calories: s.per[0], protein_g: s.per[1], carbs_g: s.per[2], fat_g: s.per[3], fiber_g: s.per[4], sugar_g: s.per[5] },
  });
  if (!data) throw new Error(`Cookbook recipe "${s.slug}" is invalid`);
  for (const step of data.steps) step.estimated_seconds = step.timer_seconds ?? 120;
  return { slug: s.slug, data };
}

export const COOKBOOK_SPECS = SPECS;
export const COOKBOOK: CookbookRecipe[] = SPECS.map(buildRecipe);
