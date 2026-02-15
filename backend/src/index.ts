import express, { Request, Response } from 'express';
import cors from 'cors';

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

interface Expense {
  name: string;
  cost: number;
  value: number;
  category: string;
}

interface OptimizeRequest {
  budget: number;
  expenses: Expense[];
}

app.get('/', (req: Request, res: Response) => {
  res.send('Backend server is running!');
});

app.post('/optimize', (req: Request, res: Response) => {
  const { budget, expenses }: OptimizeRequest = req.body;

  if (!budget || !expenses || expenses.length === 0) {
    return res.status(400).json({ message: 'Budget and expenses list are required.' });
  }

  // Knapsack algorithm implementation
  const n = expenses.length;
  // The dp table stores the maximum value that can be achieved for a given budget
  const dp: number[][] = Array(n + 1)
    .fill(0)
    .map(() => Array(budget + 1).fill(0));

  for (let i = 1; i <= n; i++) {
    const { cost, value } = expenses[i - 1];
    for (let w = 1; w <= budget; w++) {
      if (cost <= w) {
        // If the item can fit, decide whether to include it or not
        dp[i][w] = Math.max(dp[i - 1][w], value + dp[i - 1][w - cost]);
      } else {
        // If the item doesn't fit, carry over the previous best value
        dp[i][w] = dp[i - 1][w];
      }
    }
  }

  // Backtrack to find which items are in the optimal solution
  const optimizedExpenses: Expense[] = [];
  let w = budget;
  let totalCost = 0;
  for (let i = n; i > 0 && w > 0; i--) {
    if (dp[i][w] !== dp[i - 1][w]) {
      const item = expenses[i - 1];
      optimizedExpenses.push(item);
      w -= item.cost;
      totalCost += item.cost;
    }
  }

  res.json({
    optimizedExpenses: optimizedExpenses.reverse(), // Show in original order
    totalCost,
    remainingBudget: budget - totalCost,
  });
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});
