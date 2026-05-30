import { ScrollView, StyleSheet, Text, View } from 'react-native';

const resources = [
  ['SQLite', 'Local snippet database, favorites, tags, attachments, and saved AI notes.'],
  ['FileSystem', 'On-device workspace for screenshots, exported snippets, and reusable templates.'],
  ['SecureStore', 'Private AI provider tokens kept outside ordinary app preferences.'],
  ['AsyncStorage', 'Fast local preferences such as theme and editing behavior.'],
];

const workflow = [
  'Save a snippet with title, language, tags, and code.',
  'Attach screenshots or supporting files from the details screen.',
  'Generate a local explanation offline or configure AI in Settings.',
  'Export, share, or save the snippet into the file manager.',
];

export default function ExploreScreen() {
  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Text style={styles.kicker}>Developer workspace</Text>
          <Text style={styles.title}>Resources</Text>
          <Text style={styles.heroText}>A quick map of how the offline-first pieces fit together.</Text>
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Storage architecture</Text>
          {resources.map(([name, detail]) => (
            <View key={name} style={styles.resourceRow}>
              <Text style={styles.resourceName}>{name}</Text>
              <Text style={styles.resourceDetail}>{detail}</Text>
            </View>
          ))}
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Reusable flow</Text>
          {workflow.map((item, index) => (
            <View key={item} style={styles.stepRow}>
              <Text style={styles.stepNumber}>{index + 1}</Text>
              <Text style={styles.stepText}>{item}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f8f7' },
  content: { padding: 16, paddingBottom: 36, gap: 40 },
  hero: { backgroundColor: '#1d3b45', borderRadius: 8, padding: 18, gap: 8 ,top:20},
  kicker: { color: '#9edfd6', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
  title: { color: '#ffffff', fontSize: 30, fontWeight: '900' },
  heroText: { color: '#d8ece9', lineHeight: 20 },
  panel: { backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14, gap: 12 },
  sectionTitle: { color: '#102423', fontSize: 19, fontWeight: '900' },
  resourceRow: { borderTopWidth: 1, borderTopColor: '#edf2f1', paddingTop: 10 },
  resourceName: { color: '#28787c', fontWeight: '900', textTransform: 'uppercase', fontSize: 12 },
  resourceDetail: { color: '#344947', marginTop: 4, lineHeight: 20 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#eef7f5',
    color: '#28787c',
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 28,
  },
  stepText: { flex: 1, color: '#344947', lineHeight: 21 },
});
