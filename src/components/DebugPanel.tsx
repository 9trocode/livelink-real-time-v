import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/lib/auth';
import { sessionService } from '@/lib/sessions';

export function DebugPanel() {
  const { user } = useAuth();
  const [storageHealth, setStorageHealth] = useState<'unknown' | 'healthy' | 'error'>('unknown');
  const [sessionCount, setSessionCount] = useState<number>(0);
  const [testResults, setTestResults] = useState<string[]>([]);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'unavailable'>('checking');

  const addTestResult = (result: string) => {
    setTestResults(prev => [...prev.slice(-9), `${new Date().toLocaleTimeString()}: ${result}`]);
  };

  const checkBackendStatus = async () => {
    try {
      addTestResult('Checking backend status...');
      const ws = new WebSocket('ws://localhost:3001');
      
      ws.onopen = () => {
        setBackendStatus('connected');
        addTestResult('Backend server is running');
        ws.close();
      };

      ws.onerror = () => {
        setBackendStatus('unavailable');
        addTestResult('Backend connection failed: NetworkError when attempting to fetch resource.');
      };

      setTimeout(() => {
        if (backendStatus === 'checking') {
          setBackendStatus('unavailable');
          addTestResult('Backend server is not running (timeout)');
        }
      }, 3000);
    } catch (error) {
      setBackendStatus('unavailable');
      addTestResult(`Backend connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  useEffect(() => {
    checkStorageHealth();
    checkSessionCount();
    checkBackendStatus();
  }, [user]);

  const checkStorageHealth = async () => {
    try {
      // Test basic KV operations
      await window.spark.kv.set('health_check', Date.now());
      const value = await window.spark.kv.get<number>('health_check');
      if (value) {
        setStorageHealth('healthy');
        addTestResult('Local storage is healthy');
        await window.spark.kv.delete('health_check');
      } else {
        setStorageHealth('error');
        addTestResult('Local storage test failed');
      }
    } catch (error) {
      setStorageHealth('error');
      addTestResult(`Storage error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const checkSessionCount = async () => {
    try {
      if (user) {
        const sessions = await sessionService.getUserSessions(user.id);
        setSessionCount(sessions.length);
        addTestResult(`Found ${sessions.length} user sessions`);
      }
    } catch (error) {
      addTestResult(`Error counting sessions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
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
        checkSessionCount(); // Refresh count
      } catch (error) {
        addTestResult('Failed to clean up test session');
      }
    } catch (error) {
      addTestResult(`Session creation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const testJoinSession = async () => {
    if (!user) {
      addTestResult('Cannot test session join - no user logged in');
      return;
    }

    try {
      addTestResult('Creating session for join test...');
      const session = await sessionService.createSession({
        type: 'public',
        title: 'Join Test Session',
        maxParticipants: 5
      }, user.id);

      addTestResult('Testing session join...');
      await sessionService.joinSession(session.id, user.id);
      addTestResult('Join test successful (already participant)');
      
      // Clean up
      await sessionService.endSession(session.id);
      addTestResult('Join test session cleaned up');
    } catch (error) {
      addTestResult(`Join test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const testModeratorControls = async () => {
    if (!user) {
      addTestResult('Cannot test moderator controls - no user logged in');
      return;
    }

    try {
      addTestResult('Testing moderator controls...');
      
      // Create test session
      const session = await sessionService.createSession({
        type: 'private',
        title: 'Moderator Test Session',
        maxParticipants: 10
      }, user.id);

      // Test mute controls
      await sessionService.muteParticipant(session.id, 'test_participant', true);
      addTestResult('Mute control test passed');

      // Test session settings
      await sessionService.updateSessionSettings(session.id, {
        allowParticipantVideo: false,
        lockSession: true
      });
      addTestResult('Session settings update test passed');

      // Verify settings
      const settings = await sessionService.getSessionSettings(session.id);
      if (settings.lockSession && !settings.allowParticipantVideo) {
        addTestResult('Session settings verification passed');
      } else {
        addTestResult('Session settings verification failed');
      }

      // Clean up
      await sessionService.endSession(session.id);
      addTestResult('Moderator test session cleaned up');
    } catch (error) {
      addTestResult(`Moderator controls test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const clearResults = () => {
    setTestResults([]);
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Debug Panel - Preview Mode</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {backendStatus === 'unavailable' && (
          <div className="p-4 bg-warning/10 border border-warning rounded-lg space-y-2">
            <h3 className="text-sm font-semibold text-warning-foreground">⚠️ Live Streaming Unavailable</h3>
            <p className="text-xs text-muted-foreground">
              The backend WebRTC signaling server is not running. You can preview sessions locally with your camera/microphone, 
              but real-time video streaming with other users requires the backend server.
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              To enable live streaming, run: <code className="bg-muted px-1 py-0.5 rounded">npm run dev</code> in your terminal
            </p>
          </div>
        )}
        
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Backend Status:</span>
              <Badge variant={backendStatus === 'connected' ? 'default' : backendStatus === 'unavailable' ? 'destructive' : 'secondary'}>
                {backendStatus === 'checking' ? 'Checking...' : backendStatus === 'connected' ? 'Connected' : 'Unavailable'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Local Storage:</span>
              <Badge variant={storageHealth === 'healthy' ? 'default' : storageHealth === 'error' ? 'destructive' : 'secondary'}>
                {storageHealth}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Session Count:</span>
              <Badge variant="outline">
                {sessionCount}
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
            <p className="text-sm text-muted-foreground">Current Features:</p>
            <p className="text-xs">✅ Session creation & management</p>
            <p className="text-xs">✅ Camera/microphone preview</p>
            <p className="text-xs">✅ Spark KV persistence</p>
            <p className="text-xs">✅ Moderator controls UI</p>
            <p className="text-xs">{backendStatus === 'connected' ? '✅' : '❌'} Multi-user live streaming</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={checkBackendStatus}>
            Check Backend
          </Button>
          <Button size="sm" variant="outline" onClick={checkStorageHealth}>
            Test Storage
          </Button>
          <Button size="sm" variant="outline" onClick={testCreateSession} disabled={!user}>
            Test Session
          </Button>
          <Button size="sm" variant="outline" onClick={testJoinSession} disabled={!user}>
            Test Join
          </Button>
          <Button size="sm" variant="outline" onClick={testModeratorControls} disabled={!user}>
            Test Moderator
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