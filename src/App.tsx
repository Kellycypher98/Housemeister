import CleaningRoster from './CleaningRoster'
import { ErrorBoundary } from './components/ErrorBoundary'

function App() {
  return (
    <ErrorBoundary>
      <CleaningRoster />
    </ErrorBoundary>
  )
}

export default App