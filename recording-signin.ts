import { test, expect } from '@playwright/test';

test('test', async ({ page }) => {
  await page.goto('https://ngamypbmnonprod.b2clogin.com/ngamypbmnonprod.onmicrosoft.com/B2C_1A_signup_signin/oauth2/v2.0/authorize?response_type=code&client_id=293c2e40-f42d-4abe-9644-acfe1dccfc95&state=OXNUYTFibWljdzkzMWdfMzlxfl9lVXFXWmY5SWpVfnoyWkhvY3ZzMG9ET2lS%3B%252F&redirect_uri=https%3A%2F%2Fcte.myinsights.mypbm.caremark.com%2Ftuf-client-reporting-ui%2F&scope=openid%20offline_access%20https%3A%2F%2Fngamypbmnonprod.onmicrosoft.com%2F293c2e40-f42d-4abe-9644-acfe1dccfc95%2FUser.Read&code_challenge=flP70jsYCQqLmRvtK9KqdBojpPGCRSffJv-gS9MlP2U&code_challenge_method=S256&nonce=OXNUYTFibWljdzkzMWdfMzlxfl9lVXFXWmY5SWpVfnoyWkhvY3ZzMG9ET2lS');
});