// Script to create the shared dev account
const { betterAuth } = require("better-auth");
const Database = require("better-sqlite3");

const auth = betterAuth({
  database: new Database("./auth.db"),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
});

async function createDevAccount() {
  try {
    console.log("Creating dev account...");
    
    // Create user via Better Auth
    const result = await auth.api.signUpEmail({
      body: {
        email: "dev@bobber-auth.com",
        password: "DevPassword123!",
        name: "Dev User",
      },
    });

    console.log("✅ Dev account created successfully!");
    console.log("\n📧 Email: dev@bobber-auth.com");
    console.log("🔑 Password: DevPassword123!");
    console.log("\nYou can now sign in at: http://localhost:3000/dev.html");
    
  } catch (error) {
    console.error("❌ Error creating account:", error.message);
  }
}

createDevAccount();

// Made with Bob
