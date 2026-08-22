import fs from 'fs';
import path from 'path';

export interface TechStackItem {
  name: string;
  category: 'Frontend' | 'Backend' | 'Database' | 'DevOps' | 'Language' | 'Tooling' | 'Security' | 'AI / ML';
}

export class StackDetector {
  static detectStack(dirPath: string, githubLanguages: Record<string, number> = {}): TechStackItem[] {
    const stack: TechStackItem[] = [];
    const addedNames = new Set<string>();

    const addTech = (name: string, category: TechStackItem['category']) => {
      if (!addedNames.has(name.toLowerCase())) {
        addedNames.add(name.toLowerCase());
        stack.push({ name, category });
      }
    };

    // 1. GITHUB API DETECTED LANGUAGES
    if (githubLanguages && Object.keys(githubLanguages).length > 0) {
      for (const lang of Object.keys(githubLanguages)) {
        addTech(lang, 'Language');
      }
    }

    // Recursively collect contents of all manifest, config, and schema files up to 4 levels deep
    let depContent = '';
    const configNames = new Set([
      'package.json',
      'package-lock.json',
      'requirements.txt',
      'pyproject.toml',
      'pipfile',
      'pom.xml',
      'build.gradle',
      'go.mod',
      'cargo.toml',
      'pubspec.yaml',
      'dockerfile',
      'docker-compose.yml',
      'render.yaml',
      'vercel.json',
      'schema.prisma',
      '.env.example',
      '.env.sample',
      '.env.template',
    ]);

    const scanDirectoryRecursively = (currentDir: string, depth = 0) => {
      if (depth > 4) return;
      try {
        const entries = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const entry of entries) {
          const entryName = entry.name.toLowerCase();
          if (
            entryName.startsWith('.') ||
            entryName === 'node_modules' ||
            entryName === 'dist' ||
            entryName === 'build' ||
            entryName === 'vendor' ||
            entryName === '__pycache__'
          ) {
            continue;
          }

          const fullPath = path.join(currentDir, entry.name);
          if (entry.isDirectory()) {
            scanDirectoryRecursively(fullPath, depth + 1);
          } else if (entry.isFile()) {
            if (configNames.has(entryName) || entryName.endsWith('.sql') || entryName.includes('config') || entryName.includes('db')) {
              try {
                depContent += ' ' + fs.readFileSync(fullPath, 'utf-8').substring(0, 15000);
              } catch (e) {
                // ignore
              }
            }
          }
        }
      } catch (e) {
        // ignore
      }
    };

    scanDirectoryRecursively(dirPath);
    const depLower = depContent.toLowerCase();

    // 2. LANGUAGE DETECTIONS
    if (depLower.includes('typescript') || fs.existsSync(path.join(dirPath, 'tsconfig.json'))) addTech('TypeScript', 'Language');
    if (depLower.includes('javascript') || fs.existsSync(path.join(dirPath, 'package.json'))) addTech('JavaScript', 'Language');
    if (depLower.includes('python') || depLower.includes('flask') || depLower.includes('django') || depLower.includes('fastapi')) {
      addTech('Python', 'Language');
    }
    if (depLower.includes('java') || depLower.includes('spring')) addTech('Java', 'Language');
    if (depLower.includes('go.mod') || depLower.includes('golang')) addTech('Go', 'Language');
    if (depLower.includes('cargo.toml') || depLower.includes('rust')) addTech('Rust', 'Language');
    if (depLower.includes('ejs') || depLower.includes('pug') || depLower.includes('handlebars')) addTech('HTML / EJS Templates', 'Frontend');

    // 3. FRONTEND FRAMEWORKS & LIBRARIES
    if (depLower.includes('"react"') || depLower.includes('import react')) addTech('React', 'Frontend');
    if (depLower.includes('"next"') || depLower.includes('next.config')) addTech('Next.js', 'Frontend');
    if (depLower.includes('"vue"') || depLower.includes('createapp(')) addTech('Vue.js', 'Frontend');
    if (depLower.includes('"@angular/core"')) addTech('Angular', 'Frontend');
    if (depLower.includes('vite')) addTech('Vite', 'Tooling');
    if (depLower.includes('tailwind')) addTech('Tailwind CSS', 'Frontend');
    if (depLower.includes('bootstrap')) addTech('Bootstrap', 'Frontend');

    // 4. BACKEND FRAMEWORKS
    if (depLower.includes('express')) addTech('Express.js', 'Backend');
    if (depLower.includes('flask')) addTech('Flask', 'Backend');
    if (depLower.includes('django')) addTech('Django', 'Backend');
    if (depLower.includes('fastapi')) addTech('FastAPI', 'Backend');
    if (depLower.includes('@nestjs/core')) addTech('NestJS', 'Backend');
    if (depLower.includes('spring-boot') || depLower.includes('springframework')) addTech('Spring Boot', 'Backend');
    if (depLower.includes('socket.io') || depLower.includes('socket.io-client')) addTech('Socket.IO', 'Backend');

    // 5. DATABASE & ORMs
    if (depLower.includes('postgresql') || depLower.includes('psycopg2') || depLower.includes('"pg"') || depLower.includes('postgres:')) {
      addTech('PostgreSQL', 'Database');
    }
    if (depLower.includes('mysql') || depLower.includes('mysql2')) addTech('MySQL', 'Database');
    if (depLower.includes('mongodb') || depLower.includes('mongoose') || depLower.includes('pymongo') || depLower.includes('mongodb://')) {
      addTech('MongoDB', 'Database');
    }
    if (depLower.includes('prisma') || depLower.includes('@prisma/client')) addTech('Prisma ORM', 'Database');
    if (depLower.includes('sqlite') || depLower.includes('sqlite3')) addTech('SQLite', 'Database');
    if (depLower.includes('redis') || depLower.includes('ioredis')) addTech('Redis', 'Database');
    if (depLower.includes('supabase') || depLower.includes('@supabase/supabase-js')) addTech('Supabase PostgreSQL', 'Database');
    if (depLower.includes('firebase') || depLower.includes('firestore')) addTech('Cloud Firestore', 'Database');
    if (depLower.includes('sequelize')) addTech('Sequelize ORM', 'Database');
    if (depLower.includes('typeorm')) addTech('TypeORM', 'Database');

    // 6. AI & MACHINE LEARNING LIBRARIES
    if (depLower.includes('torch') || depLower.includes('pytorch')) addTech('PyTorch', 'AI / ML');
    if (depLower.includes('tensorflow')) addTech('TensorFlow', 'AI / ML');
    if (depLower.includes('sklearn') || depLower.includes('scikit-learn')) addTech('Scikit-Learn', 'AI / ML');
    if (depLower.includes('langchain')) addTech('LangChain', 'AI / ML');
    if (depLower.includes('openai')) addTech('OpenAI API', 'AI / ML');
    if (depLower.includes('transformers')) addTech('HuggingFace Transformers', 'AI / ML');

    // 7. SECURITY & AUTHENTICATION
    if (depLower.includes('jwt') || depLower.includes('jsonwebtoken') || depLower.includes('pyjwt')) addTech('JWT Authentication', 'Security');
    if (depLower.includes('passport') || depLower.includes('oauth')) addTech('OAuth 2.0', 'Security');
    if (depLower.includes('express-session') || depLower.includes('cookie-session') || depLower.includes('session')) addTech('Express Session Auth', 'Security');
    if (depLower.includes('bcrypt') || depLower.includes('bcryptjs')) addTech('Bcrypt Password Security', 'Security');
    if (depLower.includes('clerk')) addTech('Clerk Auth', 'Security');

    // 8. DEVOPS & DEPLOYMENT
    if (depLower.includes('docker') || fs.existsSync(path.join(dirPath, 'Dockerfile'))) addTech('Docker', 'DevOps');
    if (depLower.includes('render')) addTech('Render Deployment', 'DevOps');
    if (depLower.includes('vercel')) addTech('Vercel Deployment', 'DevOps');

    return stack;
  }
}
