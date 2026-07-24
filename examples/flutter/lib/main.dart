import 'package:flutter/material.dart';
import 'package:waipoint_flutter/waipoint_flutter.dart';

// The whole integration: wrap your app once.
//
// In a debug build, long-press any widget below for 500ms. A bubble appears
// with something like `PricingCard @ src/pricing_card.dart:12`; tap it to copy.
// In a release build WaypointOverlay returns its child unchanged.
void main() => runApp(const WaypointOverlay(child: DemoApp()));

class DemoApp extends StatelessWidget {
  const DemoApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Waypoint demo',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: const Color(0xFF3D5AFE),
        useMaterial3: true,
      ),
      home: const HomeScreen(),
    );
  }
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _count = 0;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Waypoint demo')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: <Widget>[
          const Text(
            'Long-press anything for 500ms, then tap the bubble to copy its '
            'source reference. Taps and scrolling keep working normally.',
          ),
          const SizedBox(height: 24),
          const PricingCard(
            plan: 'Starter',
            price: r'$0',
            blurb: 'Everything you need to try it out.',
          ),
          const SizedBox(height: 12),
          const PricingCard(
            plan: 'Pro',
            price: r'$19',
            blurb: 'For teams shipping every day.',
            highlighted: true,
          ),
          const SizedBox(height: 24),
          // Proof that Waypoint never steals the app's own gestures.
          FilledButton(
            onPressed: () => setState(() => _count++),
            child: Text('Tapped $_count times'),
          ),
          const SizedBox(height: 12),
          OutlinedButton(
            onPressed: () {},
            child: const Text('Another button'),
          ),
        ],
      ),
    );
  }
}

class PricingCard extends StatelessWidget {
  const PricingCard({
    super.key,
    required this.plan,
    required this.price,
    required this.blurb,
    this.highlighted = false,
  });

  final String plan;
  final String price;
  final String blurb;
  final bool highlighted;

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    return Card(
      elevation: highlighted ? 4 : 0,
      color: highlighted ? theme.colorScheme.primaryContainer : null,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: theme.colorScheme.outlineVariant),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: <Widget>[
                Text(plan, style: theme.textTheme.titleMedium),
                Text(price, style: theme.textTheme.headlineSmall),
              ],
            ),
            const SizedBox(height: 8),
            Text(blurb, style: theme.textTheme.bodyMedium),
          ],
        ),
      ),
    );
  }
}
