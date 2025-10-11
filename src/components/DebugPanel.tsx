import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/lib/auth';
import { sessionService } from '@/lib/sessions';

export function DebugPanel() {
  const { user } = useAuth();
  const [backendHealth, setBackendHealth] = useState<'unknown' | 'healthy' | 'error'>('unknown');
  const [wsStatus, setWsStatus] = useState<'unknown' | 'connected' | 'error'>('unknown');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<string[]>([]);

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
  const WS_HOST = import.meta.env.VITE_WS_HOST || 'localhost';
  const WS_PORT = import.meta.env.VITE_WS_PORT || '3001';

  useEffect(() => {
    checkBackendHealth();
    checkAuthToken();
  }, [user]);

  const addTestResult = (result: string) => {
    setTestResults(prev => [...prev.slice(-9), `${new Date().toLocaleTimeString()}: ${result}`]);
  };

  const checkBackendHealth = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      if (response.ok) {
        const data = await response.json();
        setBackendHealth('healthy');
        addTestResult(`Backend healthy - ${data.signaling?.activeSessions || 0} active sessions`);
      } else {
        setBackendHealth('error');
        addTestResult(`Backend error - HTTP ${response.status}`);
      }
    } catch (error) {
      setBackendHealth('error');
      addTestResult(`Backend connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const checkAuthToken = async () => {
    try {
      const token = await window.spark.kv.get<string>('echolive_auth_token');
      setAuthToken(token || null);
      if (token) {
        addTestResult('Auth token found in storage');
      } else {
        addTestResult('No auth token found');
      }
    } catch (error) {
      addTestResult(`Error checking auth token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const testWebSocketConnection = () => {
    const wsUrl = `ws://${WS_HOST}:${WS_PORT}`;
    addTestResult(`Attempting WebSocket connection to ${wsUrl}`);
    
    const ws = new WebSocket(wsUrl);
    
    const timeout = setTimeout(() => {
      ws.close();
      setWsStatus('error');
      addTestResult('WebSocket connection timeout');
    }, 5000);

    ws.onopen = () => {
      clearTimeout(timeout);
      setWsStatus('connected');
      addTestResult('WebSocket connected successfully');
      ws.close();
    };

    ws.onerror = (error) => {
      clearTimeout(timeout);
      setWsStatus('error');
      addTestResult(`WebSocket error: ${error}`);
    };
  };

  const testCreateSession = async () => {
    if (!user) {
      addTestResult('Cannot test session creation - no user logged in');
      return;
    }

    try {
      addTestResult('Creating test session...');
      const session = await sessionService.createSession({
        type: 'public',
        title: 'Debug Test Session',
        maxParticipants: 2
      }, user.id);
      
      addTestResult(`Session created successfully: ${session.id}`);
      
      // Clean up - try to end the session
      try {
        await sessionService.endSession(session.id);
        addTestResult('Test session cleaned up');
      } catch (error) {
        addTestResult('Failed to clean up test session');
      }
    } catch (error) {
      addTestResult(`Session creation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const clearResults = () => {
    setTestResults([]);
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Debug Panel</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Backend API:</span>
              <Badge variant={backendHealth === 'healthy' ? 'default' : backendHealth === 'error' ? 'destructive' : 'secondary'}>
                {backendHealth}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">WebSocket:</span>
              <Badge variant={wsStatus === 'connected' ? 'default' : wsStatus === 'error' ? 'destructive' : 'secondary'}>
                {wsStatus}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Auth Token:</span>
              <Badge variant={authToken ? 'default' : 'secondary'}>
                {authToken ? 'Present' : 'Missing'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">User:</span>
              <Badge variant={user ? 'default' : 'secondary'}>
                {user ? user.displayName : 'None'}
              </Badge>
            </div>
          </div>
          
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Configuration:</p>
            <p className="text-xs">API: {API_BASE_URL}</p>
            <p className="text-xs">WS: {WS_HOST}:{WS_PORT}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={checkBackendHealth}>
            Test API
          </Button>
          <Button size="sm" variant="outline" onClick={testWebSocketConnection}>
            Test WebSocket
          </Button>
          <Button size="sm" variant="outline" onClick={testCreateSession} disabled={!user}>
            Test Session
          </Button>
          <Button size="sm" variant="outline" onClick={clearResults}>
            Clear
          </Button>
        </div>

        {testResults.length > 0 && (
          <div className="space-y-1">
            <p className="text-sm font-medium">Test Results:</p>
            <div className="bg-muted p-3 rounded-lg max-h-40 overflow-y-auto">
              {testResults.map((result, index) => (
                <p key={index} className="text-xs font-mono text-muted-foreground">
                  {result}
                </p>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}