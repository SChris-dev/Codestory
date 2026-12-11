import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StaticFallbackStory } from './StaticFallbackStory';

interface WebGLErrorBoundaryProps {
  children: ReactNode;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class WebGLErrorBoundary extends Component<
  WebGLErrorBoundaryProps,
  WebGLErrorBoundaryState
> {
  state: WebGLErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): WebGLErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'WebGL runtime error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('WebGL stage fallback triggered:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <StaticFallbackStory
          reason={`WebGL stage encountered a runtime error (${this.state.message}) — displaying accessible terminal transcript.`}
        />
      );
    }
    return this.props.children;
  }
}
