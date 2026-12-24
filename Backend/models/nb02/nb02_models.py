
import numpy as np
from sklearn.base import BaseEstimator, ClassifierMixin
from sklearn.tree import DecisionTreeRegressor


class LogitBoost(ClassifierMixin, BaseEstimator):
    """Binary LogitBoost with regression trees (Friedman, Hastie & Tibshirani, 2000) - same as NB09."""

    def __init__(self, n_estimators=100, learning_rate=0.5, max_depth=1, random_state=42):
        self.n_estimators = n_estimators
        self.learning_rate = learning_rate
        self.max_depth = max_depth
        self.random_state = random_state

    def fit(self, X, y):
        X, y = np.asarray(X), np.asarray(y)
        self.classes_ = np.unique(y)
        y01 = (y == self.classes_[1]).astype(float)
        F, p, self.trees_ = np.zeros(len(y)), np.full(len(y), 0.5), []
        for _ in range(self.n_estimators):
            w = np.clip(p * (1 - p), 1e-10, None)
            z = np.clip((y01 - p) / w, -4, 4)
            tree = DecisionTreeRegressor(max_depth=self.max_depth, random_state=self.random_state)
            tree.fit(X, z, sample_weight=w)
            F += self.learning_rate * 0.5 * tree.predict(X)
            p = 1 / (1 + np.exp(-2 * F))
            self.trees_.append(tree)
        return self

    def predict_proba(self, X):
        X = np.asarray(X)
        F = sum(self.learning_rate * 0.5 * t.predict(X) for t in self.trees_)
        p1 = 1 / (1 + np.exp(-2 * F))
        return np.column_stack([1 - p1, p1])

    def predict(self, X):
        return self.classes_[self.predict_proba(X).argmax(1)]
