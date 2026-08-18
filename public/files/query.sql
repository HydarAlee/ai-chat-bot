SELECT game.id, game.title, game.genres,
game.mob_web_compatible, 
game.orientation, 
game.company, 
game.language, 
game.gender, 
game.age_group, 
game.description, 
game.instructions, 
game.recommended, 
game.developer,
game.updatedAt,
game.createdAt,
gc.name AS category_name, gp.name AS provider_name, sc.name AS sub_category_name,
COUNT(DISTINCT fg.id) AS favorited_by_users,
COUNT(DISTINCT gl.id) AS liked_by_users,
COUNT(DISTINCT gr.id) AS total_reviews
FROM games game 
LEFT JOIN game_categories gc ON game.category = gc.id 
LEFT JOIN game_provider gp ON game.provider_id=gp.id
LEFT JOIN game_sub_categories sc ON game.sub_category=sc.id
LEFT JOIN  game_likes gl ON gl.game_id = game.id
LEFT JOIN game_reviews gr ON gr.game_id = game.id
LEFT JOIN favorite_games fg ON fg.game_id = game.id
WHERE game.status = 1 
GROUP BY game.id;