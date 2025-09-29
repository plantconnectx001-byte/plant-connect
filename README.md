# 🌱 Flora Logistics - Plant Operations Management System

A comprehensive digital platform for managing plant operations, maintenance workflows, and team coordination in industrial environments.

![Plant Connect](https://img.shields.io/badge/Plant%20Connect-v1.0.0-green)
![React](https://img.shields.io/badge/React-18.3.1-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8.3-blue)
![Supabase](https://img.shields.io/badge/Supabase-2.57.4-green)

## 🚀 Features

### 🔐 Authentication & Security
- **Secure Login System** with email/password authentication
- **Password Reset** functionality with email verification
- **Role-based Access Control** (Technician, Supervisor, Manager, Admin)
- **Remember Me** functionality for enhanced UX

### 📊 Dashboard & Analytics
- **Role-specific Dashboards** tailored for different user types
- **Real-time KPIs** and performance metrics
- **Interactive Charts** and data visualization
- **Activity Monitoring** and trend analysis

### 📋 Checklist Management
- **Dynamic Checklist Creation** and editing
- **Assignment System** for team members
- **Progress Tracking** and completion monitoring
- **Template Library** for standardized procedures

### 📝 Logbook & Reporting
- **Digital Activity Logbook** for operations tracking
- **Issue Management** with priority levels
- **Report Generation** for management insights
- **Submission Tracking** and approval workflows

### 👥 Team Management
- **User Management** with role assignments
- **Team Structure** visualization
- **Location & Equipment** management
- **Notification System** for important updates

## 🛠️ Tech Stack

### Frontend
- **React 18** with TypeScript
- **Vite** for fast development and building
- **Tailwind CSS** for styling
- **shadcn/ui** component library
- **React Router** for navigation
- **React Hook Form** for form management
- **Zod** for validation

### Backend & Database
- **Supabase** for backend services
- **PostgreSQL** database
- **Row Level Security (RLS)** for data protection
- **Real-time subscriptions**

### UI/UX
- **Responsive Design** for all screen sizes
- **Dark/Light Mode** support
- **Accessible Components** following WCAG guidelines
- **Modern Industrial Design** aesthetic

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Supabase account and project

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/flora-logistics.git
   cd flora-logistics
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   # Copy the environment template
   cp .env.example .env.local
   
   # Add your Supabase credentials
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. **Database Setup**
   - Run the SQL migrations in the `supabase/migrations/` folder
   - Set up Row Level Security policies
   - Configure email templates in Supabase dashboard

5. **Start development server**
   ```bash
   npm run dev
   ```

6. **Open your browser**
   Navigate to `http://localhost:8080`

## 📁 Project Structure

```
flora-logistics/
├── src/
│   ├── components/          # Reusable UI components
│   │   ├── auth/           # Authentication components
│   │   ├── dashboard/      # Dashboard-specific components
│   │   ├── layout/         # Layout components
│   │   └── ui/             # Base UI components
│   ├── contexts/           # React contexts
│   ├── hooks/              # Custom React hooks
│   ├── integrations/       # External service integrations
│   ├── lib/                # Utility functions
│   ├── pages/              # Page components
│   └── utils/              # Helper utilities
├── supabase/               # Database migrations and config
├── public/                 # Static assets
└── docs/                   # Documentation
```

## 🔧 Configuration

### Supabase Setup

1. **Create a new Supabase project**
2. **Run database migrations**:
   ```sql
   -- Run all files in supabase/migrations/ in order
   ```
3. **Configure authentication**:
   - Enable email authentication
   - Set up email templates
   - Configure redirect URLs
4. **Set up Row Level Security** policies

### Email Configuration

Configure email settings in Supabase dashboard:
- **Authentication** → **Settings** → **SMTP Settings**
- **Authentication** → **Email Templates**
- **Authentication** → **URL Configuration**

## 👥 User Roles

### 🔧 Technician
- View assigned checklists
- Submit completed work
- Update equipment status
- Access activity logbook

### 👨‍💼 Supervisor
- Manage team assignments
- Review submissions
- Create and edit checklists
- Monitor team performance

### 📊 Manager
- Access analytics dashboard
- Generate reports
- Manage locations and equipment
- Oversee team structure

### ⚙️ Admin
- Full system access
- User management
- System configuration
- Database administration

## 🚀 Deployment

### Production Build
```bash
npm run build
```

### Deploy to Vercel/Netlify
1. Connect your GitHub repository
2. Set environment variables
3. Deploy automatically on push

### Deploy to Supabase
```bash
# Install Supabase CLI
npm install -g supabase

# Deploy to Supabase
supabase db push
supabase functions deploy
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Documentation**: Check the `docs/` folder
- **Issues**: Open an issue on GitHub
- **Email**: support@floralogistics.com

## 🙏 Acknowledgments

- Built with [React](https://reactjs.org/)
- UI components from [shadcn/ui](https://ui.shadcn.com/)
- Backend powered by [Supabase](https://supabase.com/)
- Icons by [Lucide](https://lucide.dev/)

---

**Plant Connect** - Streamlining industrial operations through digital innovation 🌱