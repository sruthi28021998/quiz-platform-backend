require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

async function seed() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    // --- Default admin account ---
    const adminEmail = 'admin@quizplatform.com';
    const adminPassword = 'Admin@12345'; // change immediately after first login
    const existingAdmin = await pool.query('SELECT id FROM users WHERE email = $1', [adminEmail]);

    let adminId;
    if (existingAdmin.rows.length === 0) {
      const hashed = await bcrypt.hash(adminPassword, 12);
      const result = await pool.query(
        `INSERT INTO users (name, email, password, role, status)
         VALUES ('Platform Admin', $1, $2, 'ADMIN', 'ACTIVE') RETURNING id`,
        [adminEmail, hashed]
      );
      adminId = result.rows[0].id;
      console.log(`Created default admin: ${adminEmail} / ${adminPassword}`);
    } else {
      adminId = existingAdmin.rows[0].id;
      console.log('Default admin already exists, skipping.');
    }

    // --- Sample categories ---
    const categories = ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'Python', 'Database'];
    const categoryIds = {};
    for (const name of categories) {
      const existing = await pool.query('SELECT id FROM categories WHERE name = $1', [name]);
      if (existing.rows.length > 0) {
        categoryIds[name] = existing.rows[0].id;
      } else {
        const result = await pool.query(
          'INSERT INTO categories (name, description) VALUES ($1, $2) RETURNING id',
          [name, `${name} quizzes and assessments.`]
        );
        categoryIds[name] = result.rows[0].id;
      }
    }
    console.log('Categories seeded.');

    // --- Sample quiz: JavaScript Fundamentals ---
    const existingQuiz = await pool.query('SELECT id FROM quizzes WHERE title = $1', ['JavaScript Fundamentals']);
    let quizId;
    if (existingQuiz.rows.length === 0) {
      const quizResult = await pool.query(
        `INSERT INTO quizzes (title, description, category_id, difficulty, duration_minutes, passing_score, max_attempts, status, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'PUBLISHED',$8) RETURNING id`,
        [
          'JavaScript Fundamentals',
          'Test your knowledge of JavaScript fundamentals.',
          categoryIds['JavaScript'],
          'INTERMEDIATE',
          20,
          60,
          2,
          adminId,
        ]
      );
      quizId = quizResult.rows[0].id;

      const sampleQuestions = [
        {
          question_text: 'Which method converts a JSON string into a JavaScript object?',
          explanation: 'JSON.parse() converts a JSON string into a JavaScript object.',
          options: [
            { option_text: 'JSON.stringify()', is_correct: false },
            { option_text: 'JSON.parse()', is_correct: true },
            { option_text: 'JSON.convert()', is_correct: false },
            { option_text: 'JSON.object()', is_correct: false },
          ],
        },
        {
          question_text: 'Which keyword is used to declare a constant?',
          explanation: '`const` declares a block-scoped variable that cannot be reassigned.',
          options: [
            { option_text: 'var', is_correct: false },
            { option_text: 'let', is_correct: false },
            { option_text: 'const', is_correct: true },
            { option_text: 'static', is_correct: false },
          ],
        },
        {
          question_text: 'What does HTML stand for?',
          explanation: 'HTML stands for Hyper Text Markup Language.',
          options: [
            { option_text: 'Hyper Text Markup Language', is_correct: true },
            { option_text: 'High Text Machine Language', is_correct: false },
            { option_text: 'Hyper Tool Multi Language', is_correct: false },
            { option_text: 'Home Tool Markup Language', is_correct: false },
          ],
        },
      ];

      for (let i = 0; i < sampleQuestions.length; i++) {
        const q = sampleQuestions[i];
        const qResult = await pool.query(
          `INSERT INTO questions (quiz_id, question_text, marks, explanation, order_index)
           VALUES ($1,$2,1,$3,$4) RETURNING id`,
          [quizId, q.question_text, q.explanation, i]
        );
        const questionId = qResult.rows[0].id;

        for (let j = 0; j < q.options.length; j++) {
          const opt = q.options[j];
          await pool.query(
            `INSERT INTO options (question_id, option_text, is_correct, order_index) VALUES ($1,$2,$3,$4)`,
            [questionId, opt.option_text, opt.is_correct, j]
          );
        }
      }
      console.log('Sample quiz "JavaScript Fundamentals" seeded with 3 questions.');
    } else {
      console.log('Sample quiz already exists, skipping.');
    }

    console.log('Seeding complete.');
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();