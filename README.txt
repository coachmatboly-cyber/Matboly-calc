Coach Matboly - Calorie Calculator (activation codes)
public/index.html   -> client login page (asks for the code)
public/admin.html   -> your page to create codes (/admin.html)
private/app.html    -> the real calculator (only served after a valid code)
netlify/functions   -> the small server that checks the codes
Netlify setting needed: ADMIN_KEY = your admin password
