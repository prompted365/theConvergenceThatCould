#!/usr/bin/env python3
"""
InstructOrca Winch System
Harpoon-based data loader for Microsoft Orca AgentInstruct 1M dataset

Location: /Volumes/T7 Shield/instructOrcaWorkBench/orca-agentinstruct-1M-v1/
Harpoon Manifest: docs/reference-docs/INSTRUCTORCA_HARPOON_MANIFEST.md

Usage:
    from instructorca_winch import OrcaWinch

    winch = OrcaWinch()
    creative_data = winch.pull('creative_content')
    code_data = winch.pull_multi(['code_', 'tool_use'])
    balanced = winch.pull_balanced(samples_per_category=1000)
"""

import json
import os
from pathlib import Path
from typing import List, Dict, Optional, Union
import pandas as pd
from datasets import load_dataset, concatenate_datasets, Dataset

# ============================================================================
# HARPOON COORDINATES
# ============================================================================

BASE_ANCHOR = "/Volumes/T7 Shield/instructOrcaWorkBench/orca-agentinstruct-1M-v1"
DATA_VAULT = f"{BASE_ANCHOR}/data"

# 17 Category Winch Targets
WINCH_CATEGORIES = [
    "follow_up",           # W01: 99,054 examples
    "rag",                 # W02: 50,000 examples
    "open_domain_qa",      # W03: 272,370 examples
    "text_modification",   # W04: 50,000 examples
    "text_extraction",     # W05: 50,000 examples
    "rc",                  # W06: 50,000 examples
    "creative_content",    # W07: 50,000 examples
    "code_",               # W08: 100,000 examples
    "tool_use",            # W09: ~50,000 examples
    "struct2text_flow",    # W10: 50,000 examples
    "mcq",                 # W11: 99,986 examples
    "text_classification", # W12: 50,000 examples
    "brain_teaser",        # W13: 50,000 examples
    "webagent_flow",       # W14: ~50,000 examples
    "fs_cot_flow",         # W15: 25,000 examples
    "analytical_reasoning",# W16: 25,000 examples
    "fermi",               # W17: 25,000 examples
]

# Strike Profiles (predefined category combinations)
STRIKE_PROFILES = {
    "code": ["code_", "tool_use"],
    "reasoning": ["fs_cot_flow", "analytical_reasoning", "fermi", "brain_teaser"],
    "knowledge": ["rag", "open_domain_qa", "rc"],
    "conversation": ["follow_up"],
    "creativity": ["creative_content"],
    "text_processing": ["text_modification", "text_extraction", "text_classification"],
    "structured": ["struct2text_flow", "mcq"],
    "agent": ["tool_use", "webagent_flow"],
}


# ============================================================================
# ORCA WINCH CLASS
# ============================================================================

class OrcaWinch:
    """
    Harpoon-based data retrieval system for InstructOrca dataset.

    Methods:
        pull(category) - Pull single category
        pull_multi(categories) - Pull multiple categories
        pull_profile(profile_name) - Pull predefined strike profile
        pull_balanced(samples_per_category) - Stratified sampling across all categories
        pull_local(category) - Direct parquet file access (faster, no HF)
        parse_messages(example) - Parse OpenAI message format
    """

    def __init__(self, base_path: str = BASE_ANCHOR, use_local: bool = False):
        """
        Initialize Orca Winch.

        Args:
            base_path: Path to orca-agentinstruct-1M-v1 directory
            use_local: If True, read parquet files directly (faster)
        """
        self.base_path = Path(base_path)
        self.data_vault = self.base_path / "data"
        self.use_local = use_local

        # Verify anchor exists
        if not self.base_path.exists():
            raise FileNotFoundError(
                f"Anchor not found: {self.base_path}\n"
                "Expected location: /Volumes/T7 Shield/instructOrcaWorkBench/orca-agentinstruct-1M-v1"
            )

    # ========================================================================
    # PULL METHODS (Winch Retrieval)
    # ========================================================================

    def pull(self, category: str, streaming: bool = False) -> Union[Dataset, pd.DataFrame]:
        """
        Pull single category from dataset.

        Args:
            category: One of WINCH_CATEGORIES
            streaming: If True, return streaming dataset

        Returns:
            HuggingFace Dataset or Pandas DataFrame (if use_local=True)
        """
        if category not in WINCH_CATEGORIES:
            raise ValueError(f"Invalid category: {category}. Must be one of {WINCH_CATEGORIES}")

        if self.use_local:
            return self._pull_local(category)
        else:
            return load_dataset(
                "microsoft/orca-agentinstruct-1M-v1",
                split=category,
                streaming=streaming
            )

    def pull_multi(self, categories: List[str], concat: bool = True) -> Union[Dataset, List[Dataset]]:
        """
        Pull multiple categories.

        Args:
            categories: List of category names
            concat: If True, concatenate into single dataset

        Returns:
            Single concatenated Dataset or list of Datasets
        """
        datasets = [self.pull(cat) for cat in categories]

        if concat and not self.use_local:
            return concatenate_datasets(datasets)
        else:
            return datasets

    def pull_profile(self, profile_name: str) -> Dataset:
        """
        Pull predefined strike profile.

        Args:
            profile_name: One of STRIKE_PROFILES keys

        Returns:
            Concatenated dataset from profile categories
        """
        if profile_name not in STRIKE_PROFILES:
            raise ValueError(f"Invalid profile: {profile_name}. Available: {list(STRIKE_PROFILES.keys())}")

        categories = STRIKE_PROFILES[profile_name]
        return self.pull_multi(categories, concat=True)

    def pull_balanced(self, samples_per_category: int = 1000, seed: int = 42) -> Dataset:
        """
        Pull balanced samples across all 17 categories.

        Args:
            samples_per_category: Number of samples to take from each category
            seed: Random seed for reproducibility

        Returns:
            Balanced dataset with samples_per_category * 17 examples
        """
        sampled_datasets = []

        for category in WINCH_CATEGORIES:
            ds = self.pull(category)

            # Handle both Dataset and DataFrame
            if isinstance(ds, pd.DataFrame):
                sample_size = min(samples_per_category, len(ds))
                sampled = ds.sample(n=sample_size, random_state=seed)
                sampled_datasets.append(Dataset.from_pandas(sampled))
            else:
                sample_size = min(samples_per_category, len(ds))
                sampled = ds.shuffle(seed=seed).select(range(sample_size))
                sampled_datasets.append(sampled)

        return concatenate_datasets(sampled_datasets).shuffle(seed=seed)

    def _pull_local(self, category: str) -> pd.DataFrame:
        """
        Pull data directly from local parquet files (faster).

        Args:
            category: Category name

        Returns:
            Pandas DataFrame
        """
        # Find parquet file(s) for this category
        pattern = f"{category}-*.parquet"
        files = sorted(self.data_vault.glob(pattern))

        if not files:
            raise FileNotFoundError(f"No parquet files found for category: {category}")

        # Load single or multiple parts
        if len(files) == 1:
            return pd.read_parquet(files[0])
        else:
            # Multi-part category (e.g., code_, follow_up)
            dfs = [pd.read_parquet(f) for f in files]
            return pd.concat(dfs, ignore_index=True)

    # ========================================================================
    # PARSING & FORMATTING
    # ========================================================================

    @staticmethod
    def parse_messages(example: Union[Dict, str]) -> Dict:
        """
        Parse OpenAI message format.

        Args:
            example: Dataset example or messages JSON string

        Returns:
            Dict with 'system', 'user', 'assistant' keys
        """
        # Handle both dict and string inputs
        if isinstance(example, dict):
            messages_str = example.get('messages', '[]')
        else:
            messages_str = example

        messages = json.loads(messages_str)

        return {
            'system': next((m['content'] for m in messages if m['role'] == 'system'), None),
            'user': [m['content'] for m in messages if m['role'] == 'user'],
            'assistant': [m['content'] for m in messages if m['role'] == 'assistant']
        }

    def format_for_training(self, dataset: Dataset, format_type: str = 'instruction') -> Dataset:
        """
        Format dataset for fine-tuning.

        Args:
            dataset: Input dataset
            format_type: 'instruction' or 'chat'

        Returns:
            Formatted dataset
        """
        def format_instruction(example):
            parsed = self.parse_messages(example)

            return {
                'instruction': parsed['user'][0] if parsed['user'] else '',
                'response': parsed['assistant'][0] if parsed['assistant'] else ''
            }

        def format_chat(example):
            messages = json.loads(example['messages'])
            return {'chat': messages}

        if format_type == 'instruction':
            return dataset.map(format_instruction)
        elif format_type == 'chat':
            return dataset.map(format_chat)
        else:
            raise ValueError(f"Invalid format_type: {format_type}. Must be 'instruction' or 'chat'")

    # ========================================================================
    # FILTERING & ANALYSIS
    # ========================================================================

    def filter_by_length(self, dataset: Dataset, min_tokens: int = 50, max_tokens: int = 2000) -> Dataset:
        """
        Filter examples by conversation length.

        Args:
            dataset: Input dataset
            min_tokens: Minimum token count
            max_tokens: Maximum token count

        Returns:
            Filtered dataset
        """
        def is_valid_length(example):
            messages = json.loads(example['messages'])
            total_text = ' '.join([m['content'] for m in messages])
            token_count = len(total_text.split())
            return min_tokens <= token_count <= max_tokens

        return dataset.filter(is_valid_length)

    def analyze_category(self, category: str) -> Dict:
        """
        Analyze category statistics.

        Args:
            category: Category name

        Returns:
            Dict with statistics
        """
        ds = self.pull(category)

        if isinstance(ds, pd.DataFrame):
            example_count = len(ds)
            sample = ds.iloc[0]
        else:
            example_count = len(ds)
            sample = ds[0]

        parsed_sample = self.parse_messages(sample)

        return {
            'category': category,
            'example_count': example_count,
            'sample_parsed': parsed_sample,
            'has_system_prompt': parsed_sample['system'] is not None,
            'user_turns': len(parsed_sample['user']),
            'assistant_turns': len(parsed_sample['assistant'])
        }

    # ========================================================================
    # UTILITY METHODS
    # ========================================================================

    def list_categories(self) -> List[str]:
        """List all available categories."""
        return WINCH_CATEGORIES

    def list_profiles(self) -> Dict[str, List[str]]:
        """List all strike profiles."""
        return STRIKE_PROFILES

    def get_stats(self) -> Dict:
        """Get overall dataset statistics."""
        return {
            'total_categories': len(WINCH_CATEGORIES),
            'total_examples': 1_050_040,
            'total_size_gb': 2.27,
            'categories': WINCH_CATEGORIES,
            'profiles': list(STRIKE_PROFILES.keys())
        }


# ============================================================================
# CONVENIENCE FUNCTIONS
# ============================================================================

def quick_pull(category: str, samples: Optional[int] = None) -> Dataset:
    """
    Quick pull single category.

    Args:
        category: Category name
        samples: Optional sample count

    Returns:
        Dataset
    """
    winch = OrcaWinch()
    ds = winch.pull(category)

    if samples and samples < len(ds):
        ds = ds.shuffle(seed=42).select(range(samples))

    return ds


def quick_profile(profile_name: str) -> Dataset:
    """Quick pull strike profile."""
    winch = OrcaWinch()
    return winch.pull_profile(profile_name)


def quick_balanced(samples_per_category: int = 1000) -> Dataset:
    """Quick balanced pull."""
    winch = OrcaWinch()
    return winch.pull_balanced(samples_per_category)


# ============================================================================
# CLI INTERFACE
# ============================================================================

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="InstructOrca Winch System")
    parser.add_argument('action', choices=['pull', 'profile', 'balanced', 'stats', 'list'],
                        help='Winch action')
    parser.add_argument('--category', help='Category name')
    parser.add_argument('--profile', help='Profile name')
    parser.add_argument('--samples', type=int, default=1000, help='Samples per category')
    parser.add_argument('--output', help='Output file path')

    args = parser.parse_args()

    winch = OrcaWinch()

    if args.action == 'pull':
        if not args.category:
            print("Error: --category required for pull action")
            exit(1)

        ds = winch.pull(args.category)
        print(f"Pulled {len(ds)} examples from {args.category}")

        if args.output:
            ds.to_parquet(args.output)
            print(f"Saved to {args.output}")

    elif args.action == 'profile':
        if not args.profile:
            print("Error: --profile required for profile action")
            exit(1)

        ds = winch.pull_profile(args.profile)
        print(f"Pulled {len(ds)} examples from profile '{args.profile}'")

    elif args.action == 'balanced':
        ds = winch.pull_balanced(samples_per_category=args.samples)
        print(f"Pulled {len(ds)} balanced examples ({args.samples} per category)")

    elif args.action == 'stats':
        stats = winch.get_stats()
        print("InstructOrca Dataset Statistics:")
        for key, value in stats.items():
            print(f"  {key}: {value}")

    elif args.action == 'list':
        print("Available Categories:")
        for cat in winch.list_categories():
            print(f"  - {cat}")

        print("\nAvailable Profiles:")
        for profile, cats in winch.list_profiles().items():
            print(f"  - {profile}: {cats}")
