import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  ClipboardList, 
  Users, 
  Settings, 
  CheckCircle, 
  AlertTriangle,
  Wrench,
  MapPin,
  BarChart3,
  Shield,
  Leaf
} from 'lucide-react';
import plantHero from '@/assets/plant-hero.jpg';

const Index = () => {
  const { user } = useAuth();

  // Redirect authenticated users to their appropriate dashboard
  if (user) {
    switch (user.role) {
      case 'admin':
        return <Navigate to="/admin-dashboard" replace />;
      case 'manager':
        return <Navigate to="/manager-dashboard" replace />;
      case 'supervisor':
        return <Navigate to="/supervisor-dashboard" replace />;
      default:
        return <Navigate to="/technician-dashboard" replace />;
    }
  }

  const features = [
    {
      icon: ClipboardList,
      title: 'Digital Checklists',
      description: 'Streamline inspections with customizable digital checklists',
      color: 'text-blue-500'
    },
    {
      icon: Users,
      title: 'Team Management',
      description: 'Manage teams and assign roles across multiple plant locations',
      color: 'text-green-500'
    },
    {
      icon: AlertTriangle,
      title: 'Issue Tracking',
      description: 'Report and track maintenance issues in real-time',
      color: 'text-orange-500'
    },
    {
      icon: BarChart3,
      title: 'Analytics & Reports',
      description: 'Generate comprehensive reports and track compliance metrics',
      color: 'text-purple-500'
    },
    {
      icon: Wrench,
      title: 'Equipment Management',
      description: 'Track equipment status and maintenance schedules',
      color: 'text-red-500'
    },
    {
      icon: Shield,
      title: 'Compliance Monitoring',
      description: 'Ensure regulatory compliance with automated tracking',
      color: 'text-indigo-500'
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div 
        className="relative bg-gradient-to-br from-primary to-primary-dark text-white"
        style={{
          backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.4)), url(${plantHero})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="container mx-auto px-4 py-12 sm:py-24">
          <div className="max-w-4xl mx-auto text-center">
            <div className="flex justify-center mb-6">
              <div className="flex items-center gap-3 px-4 sm:px-6 py-3 bg-white/10 backdrop-blur-sm rounded-lg border border-white/20">
                <img src="/leaf.svg" alt="Plant Connect" className="h-8 w-8 sm:h-10 sm:w-10" />
                <span className="text-xl sm:text-2xl font-bold">Plant Connect</span>
              </div>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white mb-4">
              Plant Connect
            </h1>
            <p className="text-lg sm:text-xl text-white/90 mb-6 sm:mb-8">
              Connect your plant operations with digital checklists, real-time monitoring, and comprehensive reporting.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Button size="lg" className="bg-white text-primary hover:bg-white/90 w-full sm:w-auto">
                <a href="/auth">Get Started</a>
              </Button>
              <Button size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10 w-full sm:w-auto">
                Learn More
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-12 sm:py-24 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl font-bold mb-4">Comprehensive Plant Operations Management</h2>
            <p className="text-lg sm:text-xl text-muted-foreground max-w-3xl mx-auto">
              Digitize your plant operations with our comprehensive platform designed for industrial environments.
            </p>
          </div>

          <div className="grid gap-6 sm:gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto">
            {features.map((feature, index) => (
              <Card key={index} className="border border-border hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-center gap-3 mb-2">
                    <feature.icon className={`h-6 w-6 ${feature.color}`} />
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-primary mb-2">99.9%</div>
              <div className="text-muted-foreground">System Uptime</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-primary mb-2">500+</div>
              <div className="text-muted-foreground">Plants Connected</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-primary mb-2">10k+</div>
              <div className="text-muted-foreground">Daily Inspections</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-primary mb-2">95%</div>
              <div className="text-muted-foreground">Compliance Rate</div>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="py-24 bg-primary text-white">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-4">Ready to Transform Your Plant Operations?</h2>
            <p className="text-xl mb-8 text-white/90">
              Join hundreds of plants already using Plant Connect to streamline their operations.
            </p>
            <div className="flex justify-center gap-4">
              <Button size="lg" className="bg-white text-primary hover:bg-white/90">
                <a href="/auth">Start Free Trial</a>
              </Button>
              <Button size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10">
                Contact Sales
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-12 bg-background border-t border-border">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img src="/leaf.svg" alt="Plant Connect" className="h-6 w-6" />
              <span className="font-bold">Plant Connect</span>
            </div>
            <div className="text-sm text-muted-foreground">
              © 2024 Plant Connect. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;