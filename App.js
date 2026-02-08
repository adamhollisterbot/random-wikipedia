import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
  Linking,
  Share,
  Modal,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const HISTORY_KEY = 'random_wiki_history';
const MAX_HISTORY = 5;

export default function App() {
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Load history from storage on mount
  useEffect(() => {
    loadHistory();
    fetchRandomArticle();
  }, []);

  const loadHistory = async () => {
    try {
      const stored = await AsyncStorage.getItem(HISTORY_KEY);
      if (stored) {
        setHistory(JSON.parse(stored));
      }
    } catch (e) {
      console.error('Failed to load history:', e);
    }
  };

  const saveToHistory = async (newArticle) => {
    try {
      // Add to front, remove duplicates, limit to MAX_HISTORY
      const updated = [
        newArticle,
        ...history.filter((a) => a.pageid !== newArticle.pageid),
      ].slice(0, MAX_HISTORY);
      
      setHistory(updated);
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to save history:', e);
    }
  };

  const fetchRandomArticle = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        'https://en.wikipedia.org/api/rest_v1/page/random/summary'
      );
      
      if (!response.ok) {
        throw new Error('Failed to fetch article');
      }

      const data = await response.json();
      setArticle(data);
      saveToHistory(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchRandomArticle();
  }, []);

  const openArticle = () => {
    if (article?.content_urls?.mobile?.page) {
      Linking.openURL(article.content_urls.mobile.page);
    }
  };

  const shareArticle = async () => {
    if (!article) return;

    try {
      await Share.share({
        message: `Check out this Wikipedia article: ${article.title}\n${article.content_urls?.mobile?.page}`,
        url: article.content_urls?.mobile?.page,
        title: article.title,
      });
    } catch (e) {
      console.error('Share failed:', e);
    }
  };

  const loadFromHistory = (historyArticle) => {
    setArticle(historyArticle);
    setHistoryModalVisible(false);
  };

  const renderHistoryItem = ({ item }) => (
    <TouchableOpacity
      style={styles.historyItem}
      onPress={() => loadFromHistory(item)}
    >
      {item.thumbnail?.source && (
        <Image
          source={{ uri: item.thumbnail.source }}
          style={styles.historyThumbnail}
        />
      )}
      <View style={styles.historyTextContainer}>
        <Text style={styles.historyTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.historyDescription} numberOfLines={2}>
          {item.description || item.extract?.substring(0, 80)}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Random Wikipedia</Text>
        <TouchableOpacity
          style={styles.historyButton}
          onPress={() => setHistoryModalVisible(true)}
        >
          <Text style={styles.historyButtonText}>📚 History</Text>
        </TouchableOpacity>
      </View>

      {/* Main Content */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#fff"
          />
        }
      >
        {loading && !refreshing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.loadingText}>Finding something interesting...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>😕 {error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={fetchRandomArticle}>
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : article ? (
          <View style={styles.card}>
            {/* Thumbnail */}
            {article.thumbnail?.source && (
              <Image
                source={{ uri: article.originalimage?.source || article.thumbnail.source }}
                style={styles.thumbnail}
                resizeMode="cover"
              />
            )}

            {/* Article Info */}
            <View style={styles.cardContent}>
              <Text style={styles.title}>{article.title}</Text>
              
              {article.description && (
                <Text style={styles.description}>{article.description}</Text>
              )}
              
              <Text style={styles.extract}>{article.extract}</Text>

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                <TouchableOpacity style={styles.readMoreButton} onPress={openArticle}>
                  <Text style={styles.readMoreText}>📖 Read Full Article</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.shareButton} onPress={shareArticle}>
                  <Text style={styles.shareText}>🔗 Share</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Surprise Me Button */}
      <TouchableOpacity
        style={styles.surpriseButton}
        onPress={fetchRandomArticle}
        disabled={loading}
      >
        <Text style={styles.surpriseButtonText}>🎲 Surprise Me!</Text>
      </TouchableOpacity>

      {/* History Modal */}
      <Modal
        visible={historyModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setHistoryModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Recent Articles</Text>
              <TouchableOpacity onPress={() => setHistoryModalVisible(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>
            
            {history.length === 0 ? (
              <Text style={styles.emptyHistory}>No history yet. Start exploring!</Text>
            ) : (
              <FlatList
                data={history}
                renderItem={renderHistoryItem}
                keyExtractor={(item) => item.pageid.toString()}
                style={styles.historyList}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a4e',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  historyButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#2a2a4e',
    borderRadius: 20,
  },
  historyButtonText: {
    color: '#fff',
    fontSize: 14,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
  },
  loadingText: {
    color: '#aaa',
    marginTop: 15,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 18,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#4a4a8e',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#2a2a4e',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  thumbnail: {
    width: '100%',
    height: 200,
    backgroundColor: '#3a3a5e',
  },
  cardContent: {
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#aaa',
    fontStyle: 'italic',
    marginBottom: 12,
  },
  extract: {
    fontSize: 16,
    color: '#ddd',
    lineHeight: 24,
    marginBottom: 20,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  readMoreButton: {
    flex: 1,
    backgroundColor: '#4a4a8e',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  readMoreText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  shareButton: {
    backgroundColor: '#3a3a5e',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  shareText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  surpriseButton: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: '#6c5ce7',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
    shadowColor: '#6c5ce7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  surpriseButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a2e',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    maxHeight: '70%',
    paddingBottom: 30,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a4e',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeButton: {
    fontSize: 24,
    color: '#aaa',
    padding: 5,
  },
  historyList: {
    padding: 10,
  },
  historyItem: {
    flexDirection: 'row',
    backgroundColor: '#2a2a4e',
    borderRadius: 12,
    padding: 12,
    marginVertical: 5,
    marginHorizontal: 10,
    alignItems: 'center',
  },
  historyThumbnail: {
    width: 50,
    height: 50,
    borderRadius: 8,
    marginRight: 12,
    backgroundColor: '#3a3a5e',
  },
  historyTextContainer: {
    flex: 1,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  historyDescription: {
    fontSize: 13,
    color: '#aaa',
  },
  emptyHistory: {
    color: '#aaa',
    textAlign: 'center',
    padding: 40,
    fontSize: 16,
  },
});
