async function testAuth() {
  const email = `testuser${Date.now()}@example.com`;
  const password = 'password123';
  
  try {
    console.log('--- Registering ---');
    let res = await fetch('http://localhost:5000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name: 'Test User' })
    });
    console.log('Register Response:', res.status);
    let cookies = res.headers.get('set-cookie');
    console.log('Register Cookies:', cookies);

    console.log('\n--- Logging in ---');
    res = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    console.log('Login Response:', res.status);
    cookies = res.headers.get('set-cookie');
    console.log('Login Cookies:', cookies);

    if (cookies) {
      console.log('\n--- Checking Auth with Cookie ---');
      res = await fetch('http://localhost:5000/api/auth/check', {
        headers: { Cookie: cookies.split(';')[0] }
      });
      console.log('Auth Check Response:', res.status);
      
      console.log('\n--- Checking History Stats ---');
      res = await fetch('http://localhost:5000/api/history/stats', {
        headers: { Cookie: cookies.split(';')[0] }
      });
      console.log('Stats Response:', res.status);
      const stats = await res.json();
      console.log('Stats:', stats);
    } else {
      console.log('No cookie received to check auth!');
    }
  } catch (err) {
    console.error('Error:', err);
  }
}

testAuth();
