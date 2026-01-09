import json
from datetime import datetime
import pandas as pd
import matplotlib.pyplot as plt

def create_timeseries_from_conversations(json_file):
    # Load the conversations JSON
    with open(json_file, 'r') as file:
        conversations = json.load(file)

    # Extract creation dates
    creation_dates = []
    for conversation in conversations:
        timestamp = conversation.get('create_time', None)
        if timestamp:
            # Convert timestamp to a datetime object
            date = datetime.fromtimestamp(timestamp)
            creation_dates.append(date.date())  # Extract only the date

    # Create a DataFrame
    df = pd.DataFrame(creation_dates, columns=['date'])
    time_series = df['date'].value_counts().sort_index()

    # Plot the time series
    plt.figure(figsize=(10, 6))
    time_series.plot(kind='line', marker='o')
    plt.title('Conversations by Start Date')
    plt.xlabel('Date')
    plt.ylabel('Number of Conversations')
    plt.grid()
    plt.xticks(rotation=45)
    plt.tight_layout()
    plt.show()

    return time_series

def create_monthly_timeseries(json_file):
    # Load the conversations JSON
    with open(json_file, 'r') as file:
        conversations = json.load(file)

    # Extract creation dates
    creation_dates = []
    for conversation in conversations:
        timestamp = conversation.get('create_time', None)
        if timestamp:
            # Convert timestamp to a datetime object
            date = datetime.fromtimestamp(timestamp)
            creation_dates.append(date)

    # Create a DataFrame
    df = pd.DataFrame(creation_dates, columns=['datetime'])
    df['month'] = df['datetime'].dt.to_period('M')  # Extract year-month

    # Group by month
    time_series = df.groupby('month').size()

    # Plot the time series
    plt.figure(figsize=(12, 6))
    time_series.plot(kind='bar', color='skyblue')
    plt.title('Conversations by Month')
    plt.xlabel('Month')
    plt.ylabel('Number of Conversations')
    plt.grid(axis='y')
    plt.xticks(rotation=45)
    plt.tight_layout()
    plt.show()

    return time_series

# Example usage
# timeseries = create_timeseries_from_conversations('conversations.json')
# timeseries

# Run the script for monthly grouping
monthly_timeseries = create_monthly_timeseries('conversations.json')
monthly_timeseries